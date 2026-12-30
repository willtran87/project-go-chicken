import * as T from 'three';
import { group, kit, sides, ink, cream, gold, TAU, PI, paint } from './tour-kit.js';
import { release } from './assets.js';
import { clamp, rng, smooth } from '../race/path.js';
import { ARC, GAP, LEG, BUMPERS, BOARD, nest, tide, obstacleD, obstacleH } from '../tracks/platinum.js';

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
    rot.setFromAxisAngle(v.set(1, 0, 0), PI / 2);
    p.set(-d, -s, h);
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
    this.scene.fog = new T.Fog(haze[this.id], sky ? 350 : 40, { orbit: 580, reef: 165, fall: 2150, multibawk: 170 }[this.id]);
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
      a.rotation.x = -PI / 2;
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
      for (let s = i ? 0 : -12; s < ARC; s += 2) {
        const a = place(g, this.id, i * LEG + s + 1);
        K.box(a, s >= 144 ? (s % 4 ? '#f88c30' : '#ffcb45') : s % 8 ? crater : '#545687', 0, -0.19, 0, 23, 0.38, 2.045);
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
      for (let j = 0; j < 6; j++) {
        const sat = place(g, this.id, i * LEG + 25 + j * 42, j % 2 ? -26 : 32, 15 + r() * 20);
        sat.rotateZ(r() * PI);
        K.tube(sat, cream, 0, 0, 0, 1.4, 5);
        K.tube(sat, gold, 0, 2.4, 0, 1.46, 0.62);
        for (const k of sides) {
          K.box(sat, '#dadbee', k * 6, 0, 0, 10, 3.5, 0.29);
          for (let b = 0; b < 5; b++) K.box(sat, '#2952ad', k * (2 + b * 1.97), 0, 0, 1.84, 3.22, 0.31);
        }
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
      K.box(ship, '#59669a', 5.91*k, 4.4, 4.84, 11.62, 9.72, 0.28);
      K.box(ship, cyan, 0.22*k, 4.35, 4.66, 0.13, 9.5, 0.1);
      K.box(ship, ink, 6*k, 4.94, 4.64, 9.8, 3.4, 0.18);
      K.box(ship, '#2579ae', 6*k, 4.94, 4.51, 9.25, 2.86, 0.14);
      for (const x of [3.7, 6, 8.3]) K.box(ship, ink, x*k, 4.94, 4.4, 0.18, 3.02, 0.16);
      for (let j = 0; j < 4; j++) {
        const x = (j + 0.5)*2.68*k;
        K.ring(ship, cyan, x, -0.47, 2.85, 1.07, 1.07, 0.16, PI/2);
        K.box(ship, yellow, x, 1.2, 4.62, 1.85, 0.47, 0.1, 0, 0, k*0.37);
        K.box(ship, cyan, x, 7.7, 4.62, 1.7, 0.2, 0.1);
        K.box(ship, cream, k*10.8, -0.47, -1.4-j*2.7, 0.24, 0.04, 1.7);
      }
    }
    this.finish(ship, 0);
  }

  finish(g, y) {
    const K = this.k;
    for (const k of sides) {
      const x = 11.5 * k;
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
    for (let i = 0; i < 155; i++) {
      const a = i * 2.4,
        d = 45 + r() * 360;
      const cloud = group(g, d * Math.cos(a), -r() * (L - 150), d * Math.sin(a));
      const size = Math.min(d * 0.26, 36);
      for (let j = 0; j < 7; j++)
        K.ball(
          cloud,
          i % 4 ? '#ffffff' : '#d4e8ff',
          (r() - 0.5) * size * 2.4,
          (r() - 0.5) * size * 0.67,
          (r() - 0.5) * size * 1.2,
          size,
          size * (0.5 + r() * 0.5),
          size,
        );
    }
    for (let i = 0; i < 630; i++) {
      const a = i * 2.399,
        d = 17 + r() * 32;
      K.tube(g, '#d6faff', d * Math.cos(a), -r() * (L - 32), d * Math.sin(a), 0.035, 2 + r() * 6);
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
    const K = this.k,
      g = this.decor;
    this.stars();
    const enamel = paint(1152, 1344, (c) => {
      const grad = c.createRadialGradient(576, 595, 12, 576, 595, 850);
      grad.addColorStop(0, '#77298a');
      grad.addColorStop(1, '#1c1249');
      c.fillStyle = grad;
      c.fillRect(0, 0, 1152, 1344);
      c.translate(576, 1312);
      c.scale(32, -32);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const path = (points, color, width) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        for (const [x, y] of points) c.lineTo(x, y);
        c.stroke();
      };
      for (let j = 0; j < 120; j++) {
        const x = this.rand() * 36 - 18,
          z = this.rand() * 42 - 1;
        path(
          [
            [x - 0.14, z],
            [x + 0.14, z],
          ],
          '#ab68d4',
          0.06,
        );
        path(
          [
            [x, z - 0.14],
            [x, z + 0.14],
          ],
          '#ab68d4',
          0.06,
        );
      }
      for (const k of sides) {
        for (let i = 0; i < 3; i++)
          path(
            [
              [k * (1 + i), 0],
              [k * (16 - i), 9],
              [k * (16 - i), 31],
              [k * (9 - i), 38],
              [0, 38],
            ],
            ['#ff6950', '#ffc847', '#ee2c89'][i],
            0.26,
          );
        for (let j = 0; j < 3; j++)
          path(
            [
              [k * 7, 24 + j * 2],
              [k * 9, 25 + j * 2],
              [k * 11, 24 + j * 2],
            ],
            '#ffcb5e',
            0.62,
          );
      }
      for (const [x, z] of BUMPERS)
        for (let j = 0; j < 2; j++) {
          c.strokeStyle = j ? '#ff5887' : '#ffa449';
          c.lineWidth = j ? 0.14 : 0.33;
          c.beginPath();
          c.arc(x, z, 3.55 + j * 0.55, 0, TAU);
          c.stroke();
        }
      c.scale(1, -1);
      c.textAlign = 'center';
      c.font = '3px "Bowlby One"';
      c.fillStyle = '#220958';
      c.strokeStyle = '#220958';
      c.lineWidth = 0.55;
      c.strokeText('MULTIBAWK!', 0, -7.7, 19);
      c.fillStyle = '#ffe899';
      c.fillText('MULTIBAWK!', 0, -7.7, 19);
    });
    const field = new T.Mesh(new T.PlaneGeometry(36, 42), enamel);
    field.position.set(0, 0, 20);
    field.rotation.set(-PI / 2, 0, PI);
    this.scene.add(field);
    K.box(g, '#4b255e', 0, -1.7, 20, 39, 3.3, 45);
    for (const side of sides) {
      K.box(g, ink, side * 18.5, 0, 20, 1.5, 3, 44);
      K.box(g, pink, side * 18.5, 1.52, 20, 0.44, 0.13, 44);
      for (let i = 0; i < 23; i++) K.ball(g, i % 2 ? yellow : cream, side * 19.38, 0.8, i * 1.83, 0.4);
      for (let i = 0; i < 2; i++) {
        const rail = new T.CatmullRomCurve3(
          [
            [side * 17.5, 0, 1],
            [side * 19.4, 1.6, 6],
            [side * 22.3, 3 + i, 12],
            [side * 21, 3 + i, 23],
            [side * 27, 2, 32],
            [side * 20, 1, 42],
            [side * 6, 1, 42],
          ].map(([x, y, z]) => new T.Vector3(x, y, z)),
        );
        this.scene.add(
          new T.Mesh(new T.TubeGeometry(rail, 90, 0.34, 9), new T.MeshStandardMaterial({ color: '#dad6ff', roughness: 0.24 })),
        );
      }
      K.pole(g, '#ff8040', [side * 18, 1, 41], [side * 4.5, 1, 41], 1);
      for (let i = 0; i < 8; i++) K.cone(g, cream, side * (5.7 + i * 1.68), 2.2, 42, 1.47, 3 + this.rand() * 4);
    }
    this.paddles = sides.map((k) => {
      const arm = group(this.scene, k * 15, 0.55, 2.29);
      K.box(arm, '#cf193f', -k * 7, 0, 0, 14, 0.96, 2.25);
      K.box(arm, '#ff8b4f', -k * 7, 0.49, 0, 14, 0.16, 1.86);
      K.box(arm, cream, -k * 7, 0.58, 0.2, 12, 0.13, 0.28);
      K.tube(arm, '#ef2145', 0, 0, 0, 1.77, 1.19);
      K.tube(arm, cream, 0, 0.68, 0, 1.15, 0.33);
      K.tube(arm, '#f9394e', -k * 14, 0, 0, 1.17, 1.1);
      K.batch(arm, 'flipper');
      return arm;
    });
    this.lights = BUMPERS.map(([d, s]) => {
      const disc = group(this.scene, -d, 0.03, s);
      K.tube(disc, '#20887e', 0, 0, 0, 3.2, 0.05);
      K.ring(disc, cyan, 0, 0.09, 0, 3, 3, 0.58, PI / 2);
      K.box(disc, cream, 0.97, 0.15, -0.37, 1.94, 0.08, 0.51, 0, -0.79);
      K.box(disc, cream, -0.45, 0.15, 0.05, 3.18, 0.08, 0.51, 0, 0.79);
      K.batch(disc, 'lit');
      return disc;
    });
    this.bumpers = BUMPERS.map(([d, s], i) => {
      const g = group(this.scene, -d, 0, s);
      const color = ['#ec355c', '#1aadd7', '#9448eb'][i];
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
    this.yolk = group(this.scene, 0, 0, BOARD);
    K.ball(this.yolk, yellow, 0, 1.8, 2.8, 4.8, 4.9, 3.6);
    K.ring(this.yolk, cream, 0, 1.6, 1, 5, 5, 5);
    K.batch(this.yolk, 'yolk');
    this.lock = group(this.scene, 0, 0.7, 39.5);
    K.box(this.lock, '#d5214a', 0, 0.55, 0, 9.4, 1.44, 1.75);
    for (let i = -2; i <= 2; i++) K.box(this.lock, cream, i * 1.82, 1.32, 0, 0.88, 0.1, 1.78, 0, 0.34);
    K.batch(this.lock, 'lock');
  }

  update(dt) {
    this.t += dt;
    const time = this.race.time;
    for (const f of this.live) f(time);
    for (const { a, o } of this.pickups) a.rotation.y = this.t * 2.4 + o.s;
  }
  focus(camera) {
    this.starlight?.position.copy(camera.position);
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
