import * as T from 'three';
import { waterMaterial } from './materials.js';
import { kit, group, stage, board, sides, PI, ink, mint, cream } from './tour-kit.js';
import { grandstands } from './tour-crowd.js';
import { silverSets } from './silver-sets.js';
import { featherSets } from './feather-sets.js';

// Sky gradient, running surface, outer rail, inner rail, floor.
const palettes = {
  golf: ['#238cfd', '#ffefaa', '#47ad4e', '#e93440', '#fff2bf', '#458c40'],
  wash: ['#46bfff', '#f9dffe', '#59ceef', '#ff5d94', '#fcf2fe', '#8ccee4'],
  snow: ['#2375d4', '#a5daff', '#c5ecff', '#2284ce', '#fd5252', '#e5fbff'],
  park: ['#190d53', '#ec528e', '#ac458b', '#ff4056', '#ffe226', '#372469'],
  museum: ['#26215a', '#faad70', '#bf897f', '#754330', '#eba937', '#64324a'],
  pirate: ['#1679c4', '#ffedac', '#c08845', '#542c29', '#feb850', '#069aaf'],
  ufo: ['#0a0a39', '#753ba6', '#4767a0', '#182145', '#4bfff6', '#181337'],
  express: ['#341f71', '#ff9053', '#8f5150', '#683044', '#ffc539', '#8c3735'],
};
function surface(color, tex, edge, strip, smooth) {
  const tint = new T.Color(color);
  if (tex === 'stone') tint.multiply(new T.Color(4.3, 5, 2.5));
  if (tex === 'grass') tint.multiply(new T.Color(5, 2.6, 8));
  if (tex === 'wood') tint.multiply(new T.Color(1.6, 3.4, 8));
  return {
    a: tex,
    b: 'stone',
    tintA: tint,
    tintB: new T.Color(edge).multiplyScalar(3),
    scaleA: tex === 'wood' ? 11 : 16,
    scaleB: 9,
    rough: smooth ? 0.22 : 0.72,
    roughB: 0.74,
    rag: 0,
    sharp: 0.09,
    bump: smooth ? 0.1 : 0.4,
    wear: 0.04,
    trim: strip,
  };
}

// Seamless track tiles. The long axis follows the road even on banked bends.
function paint(id, tex) {
  const el = document.createElement('canvas');
  el.width = el.height = 512;
  const c = el.getContext('2d');
  c.fillStyle = '#8276a3';
  c.fillRect(0, 0, 512, 512);
  if (id === 'wash' || id === 'snow') {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#ffffff0e' : '#3313550d';
      c.fillRect(i * 32, 0, 32, 512);
      if (id === 'snow') continue;
      for (const dx of [-512, 0, 512])
        for (const dy of [-512, 0, 512]) {
          const x = ((i * 179) % 512) + dx,
            y = ((i * 227) % 512) + dy,
            r = 6 + i * 2;
          c.beginPath();
          c.arc(x, y, r, 0, 2 * PI);
          c.strokeStyle = '#ffffff4d';
          c.lineWidth = 3;
          c.stroke();
          c.beginPath();
          c.arc(x, y, 0.73 * r, 3.6, 4.8);
          c.lineWidth = 5;
          c.stroke();
        }
    }
  } else if (id === 'ufo' || id === 'express') {
    for (const x of [0, 128, 256, 384]) {
      c.fillStyle = '#290f3666';
      c.fillRect(x, 0, 4, 512);
      c.fillStyle = '#ffffff44';
      c.fillRect(x + 4, 0, 3, 512);
      for (const y of [8, 484]) {
        c.fillStyle = '#321e46';
        c.fillRect(x + 14, y, 10, 10);
        c.fillStyle = id === 'ufo' ? '#8fefff' : '#cec8ce';
        c.fillRect(x + 15, y, 8, 6);
      }
      if (id === 'ufo')
        for (let j = 0; j < 3; j++) {
          c.fillStyle = '#81daff';
          c.fillRect(x + 50, 210 + j * 28, 26, 12);
        }
    }
    c.fillStyle = '#28142799';
    c.fillRect(0, 502, 512, 10);
  } else if (id === 'park') {
    for (let j = 0; j < 8; j++) {
      c.fillStyle = '#e8c39970';
      c.fillRect(0, j * 64, 512, 9);
    }
    for (const x of [88, 420]) {
      c.fillStyle = '#281238';
      c.fillRect(x - 15, 0, 29, 512);
      c.fillStyle = '#f6e289';
      c.fillRect(x - 6, 0, 13, 512);
    }
  }
  const tile = new T.CanvasTexture(el);
  tile.colorSpace = T.SRGBColorSpace;
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.anisotropy = 8;
  tex.stone = tile;
}

function zone(w, z) {
  if (z.t === 'cup' || z.t === 'bounce') {
    const k = kit(),
      base = stage(w.scene, z.path, z.s0 + z.len / 2, z.d, 0.12);
    const cup = z.t === 'cup',
      color = cup ? cream : w.track.def.id === 'ufo' ? mint : '#ff74ac';
    const s = z.s0 + z.len / 2;
    base.rotation.set(Math.atan(z.path.val(z.path.ty, s)), base.rotation.y, Math.atan(z.path.val(z.path.b, s)), 'YXZ');
    k.tube(base, cup ? ink : color, 0, 0, 0, 3, 0.15, 3);
    k.ring(base, '+' + color, 0, 0.15, 0, 3, 3, 2, PI / 2);
    if (!cup) {
      for (let i = -1; i <= 1; i++) for (const s of sides) k.box(base, cream, 0.64 * s, 0.12, i * 1.16, 1.65, 0.12, 0.46, 0, -s * 0.5);
      z.pop = 0;
      w.tick.push((dt) => {
        z.pop = Math.max(0, z.pop - dt * 2);
        base.scale.y = 1 + Math.sin(z.pop * PI) * 3;
      });
    }
    k.batch(base, 'zone');
    return true;
  }
  return z.t === 'oil' && w.track.def.id === 'snow';
}

function theme(id, gantry) {
  const [top, low, road, a, b, ground] = palettes[id];
  const dark = ['park', 'museum', 'ufo', 'express'].includes(id),
    wet = id === 'pirate' || id === 'park';
  const tex = id === 'golf' ? 'grass' : id === 'pirate' ? 'wood' : 'stone';
  const alt = id === 'snow' ? '#63bdf4' : id === 'ufo' ? '#964fe7' : '#df9856';
  return {
    spectators: true,
    // Batch longer stretches of the same surface to cover the crowd draws
    // in each viewport. Keep the same road samples, edges and bridge cuts.
    roadBatch: 48,
    props: ['farm', 'stadium'],
    textures: [...new Set([tex, 'stone', 'wood'])],
    sun: { dir: [-0.55, dark ? 0.62 : 0.82, 0.45], color: id === 'ufo' ? '#d2bfff' : dark ? '#ffcca5' : '#fff2d8', power: dark ? 3 : 3.8 },
    hemi: [dark ? '#b8bcff' : '#e0f1ff', dark ? '#854880' : '#bc9881', 1.2],
    rim: { color: dark ? '#4fe3ff' : '#ffe2b0', power: 0.85, dir: [0.6, 0.45, -1] },
    fog: [low, id === 'snow' ? 0.0045 : dark ? 0.0058 : 0.005],
    sky: {
      top,
      mid: new T.Color(top).lerp(new T.Color(low), 0.37),
      low,
      ground,
      sunColor: '#ffedab',
      sunSize: 0.049,
      sunPower: dark ? 3 : 9,
      glow: 0.6,
      stars: dark ? 1.65 : 0,
      clouds: id === 'ufo' ? 0 : 0.34,
      cloudLight: dark ? '#ffa6bc' : '#fffce6',
      cloudDark: dark ? '#704a9e' : '#abccf1',
    },
    look: {
      exposure: dark ? 1.22 : 1,
      bloom: dark ? 0.13 : 0.07,
      rays: id === 'ufo' ? 0 : 0.42,
      sat: 1.08,
      lift: [0.006, 0.003, 0.015],
      gain: [1, 1, 1],
      vig: 0.32,
    },
    terrain: id === 'snow' ? { base: (x, z) => 45 + 35 * Math.cos(x * 0.018) * Math.sin(z * 0.037), flat: 6, blend: 75, sink: 1.6 } : null,
    paint: ['wash', 'snow', 'park', 'ufo', 'express'].includes(id) ? (tex) => paint(id, tex) : null,
    under: a,
    oil: '#a4f8ff',
    mud: id === 'golf' ? '#d58f39' : '#533028',
    ramp: [a, cream, b],
    zone,
    surfaces: [
      surface(road, tex, id === 'snow' ? ground : a, b, id === 'wash' || id === 'museum'),
      surface(alt, ['snow', 'ufo'].includes(id) ? 'stone' : 'wood', a, b, true),
    ],
    wall(w, p, side) {
      const m = (w.rails ??= new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.55 }));
      const colors = [a, b].map((c) => new T.Color(c).toArray());
      const H = id === 'golf' ? 0.64 : id === 'snow' ? 0.87 : 1.15;
      const profile = [
        [0, -1.2],
        [0, H * 0.55],
        [0, H * 0.94],
        [0.22, H],
        [0.72, H],
        [0.8, -1],
      ];
      w.extrude(p, side, 0, profile, m, { color: (s, j) => colors[j === 2 || j === 3 ? 1 : Math.floor(s / 5) % 2 && id !== 'ufo' ? 1 : 0] });
    },
    dress(w) {
      gantry(w);
      const M = w.track.main,
        root = group(w.statics),
        k = kit();
      const floor = id === 'express' ? -30 : id === 'golf' ? -1.3 : wet ? 0 : -2;
      if (id !== 'snow') {
        const geo = new T.PlaneGeometry(1600, 1600, 2, 2).rotateX(-PI / 2);
        const mat = wet ? waterMaterial(ground, { deep: id === 'park' ? '#170e38' : '#08528d' }) : new T.MeshStandardMaterial({ color: ground });
        const plane = new T.Mesh(geo, mat);
        plane.name = wet ? 'water' : 'floor';
        plane.position.y = floor;
        plane.receiveShadow = true;
        w.statics.add(plane);
      }
      const spot = (at, ds = 0, d = 0, path = 0) => {
        const p = w.track.paths[path];
        return stage(root, p, p.sAt(at) + ds, d);
      };
      const sign = (at, txt, tint = a, ds = 0) => {
        const s = M.sAt(at) + ds,
          g = stage(w.scene, M, s);
        board(g, txt, tint, 20, 13);
        for (const side of sides) k.tube(spot(at, ds), a, 10.25 * side, 5, 0, 0.46, 18, 0.46);
      };
      const every = (spacing, fn) => {
        const end = w.track.def.sectors ? M.sAt(w.track.def.sectors.at(-1)) : M.len;
        for (let s = 0, i = 0; s < end; s += spacing, i++) fn(stage(root, M, s), i, s);
      };
      // Claim the space a prop or an entire animation needs before scattering
      // neighbours. Test oriented footprints against all roads and shortcuts.
      const footprint = (g, hx, hz = hx) => ({
        x: g.position.x, z: g.position.z, c: Math.cos(g.rotation.y), n: Math.sin(g.rotation.y), hx, hz,
      });
      const reserve = (g, hx, hz) => w.taken.push(footprint(g, hx, hz));
      for (const h of w.track.def.hazards) {
        if (h.kind === 'tentacle' || h.kind === 'foot') {
          const d = Math.sign(h.d) * (h.kind === 'foot' ? 20 : 24);
          reserve(spot(h.at, h.ds ?? 0, d), 13, h.kind === 'foot' ? 22 : 16);
        }
        if (h.t === 'sails') reserve(spot(h.at, 7), 15, 13);
      }
      const lots = (step, offset, size, fn) =>
        every(step, (_, i, s) => {
          const [hx, hz = hx] = typeof size === 'function' ? size(i) : [size];
          for (const side of sides) {
            for (let extra = 0; extra <= hx; extra += 4) {
              const q = M.pos(s, side * (offset + extra));
              if (w.clear(q.x, q.z) < Math.min(hx, hz)) continue;
              const g = new T.Group();
              g.position.set(q.x, id === 'snow' ? w.height(q.x, q.z) : floor, q.z);
              g.rotation.y = q.yaw + PI;
              if (!w.free(footprint(g, hx, hz))) continue;
              root.add(g);
              reserve(g, hx, hz);
              fn(g, side, i, q);
              break;
            }
          }
        });
      const junction = (s, d) => {
        const q = M.pos(s, d);
        return w.track.branches.some(({ path }) => {
          const n = path.find(q.x, q.z),
            u = path.pos(n.s);
          return Math.hypot(q.x - u.x, q.z - u.z) < path.val(path.w, n.s) + path.val(path.sh, n.s) + 2.5;
        });
      };
      for (const fork of w.track.branches) {
        const q = fork.path.pos(32),
          right = M.find(q.x, q.z).d > 0;
        const g = stage(w.scene, M, fork.sIn - 13);
        const side = right ? 1 : -1;
        const label = fork.name.toUpperCase();
        board(g, right ? label + '  >>' : '<<  ' + label, '#0e6d6c', 14, 10, side * 5);
        k.tube(stage(root, M, fork.sIn - 13), ink, side * 10.1, 4, 0, 0.31, 13, 0.31);
      }
      const fans = grandstands(w, root, k, floor);
      const set = silverSets[id] ?? featherSets[id];
      set({ ...k, w, root, M, spot, sign, every, lots, floor, junction, reserve });
      k.batch(root, id + ' scenery', true);
      w.crowd(fans);
    },
  };
}
export const tourThemes = (gantry) => Object.fromEntries(Object.keys(palettes).map((id) => [id, theme(id, gantry)]));
