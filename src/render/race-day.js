import { group, kit, sides, cream, gold, red, ink, mint, PI } from './tour-kit.js';
import { makeProp } from './assets.js';

// A seated chick, modelled from the cushion up. Keep the wings pivoted at
// the shoulders so riders can wave without sliding around on their seats.
export function passenger(g, { bead, cone }, color, scarf, winter = false) {
  const head = group(g, 0, 1.24, 0.08);
  bead(g, color, 0, 0.62, 0, 0.73, 0.71, 0.66);
  bead(g, cream, 0, 0.55, 0.33, 0.58, 0.58, 0.41);
  bead(g, scarf, 0, 1.03, 0, 0.78, 0.24, 0.72);
  bead(head, color, 0, 0.28, 0, 0.8, 0.73, 0.75);
  cone(head, '#ff9029', 0, 0.16, 0.82, 0.29, 0.51, 0.16, PI / 2);
  const wings = [];
  for (const d of sides) {
    bead(head, ink, 0.32*d, 0.39, 0.66, 0.103, 0.149, 0.071);
    bead(head, '+#ffffff', 0.32*d - 0.025, 0.45, 0.719, 0.035);
    bead(head, '#ef855e', 0.5*d, 0.17, 0.55, 0.129, 0.077, 0.073);
    bead(g, '#ff922f', 0.35*d, 0.11, 0.56, 0.24, 0.13, 0.36);
    const wing = group(g, d*0.62, 0.94, 0.13);
    bead(wing, color, 0, -0.35, 0, 0.21, 0.49, 0.32);
    wings.push(wing);
  }
  if (winter) {
    bead(head, scarf, 0, 0.87, -0.04, 0.81, 0.46, 0.79);
    bead(head, cream, 0, 0.73, 0, 0.855, 0.175, 0.82);
    bead(head, cream, 0, 1.35, 0, 0.24);
  } else {
    for (let j = -1; j <= 1; j++) bead(head, red, 0, 1.04, j*0.25, 0.145, j ? 0.22 : 0.31, 0.19);
  }
  return (t, wave) => {
    head.rotation.y = 0.26*Math.sin(t*1.3);
    head.rotation.x = 0.09*Math.sin(t*3);
    wings[0].rotation.z = -0.38 - 0.13*Math.sin(t*4);
    wings[1].rotation.z = 0.4 + wave*(1.48 + 0.49*Math.sin(t*9));
  };
}

// Moon moths hover beside the lanterns, staying above the egg boxes and
// away from the racing line. Each patterned wing folds at the thorax.
export function moths(w, log) {
  const root = group(log, 0, 10, -24);
  const K = kit();
  const flutter = [];
  for (const d of sides) for (let i=0; i<3; i++) {
    const body = group(root);
    const wings = sides.map(s => {
      const hinge = group(body);
      K.bead(hinge, i%2 ? '#fbb0f8' : '#68fcea', 0.53*s, 0.38, 0, 0.64, 0.37, 0.085, 0, 0, 0.66*s);
      K.bead(hinge, '#9786ff', 0.39*s, -0.18, 0, 0.37, 0.26, 0.07, 0, 0, -0.5*s);
      K.bead(hinge, ink, 0.69*s, 0.52, 0, 0.154, 0.154, 0.096);
      K.bead(hinge, '+#fff7bc', 0.69*s, 0.52, 0, 0.089, 0.089, 0.108);
      return hinge;
    });
    K.bead(body, '+#ffee90', 0, -0.1, 0, 0.119, 0.4, 0.115);
    K.bead(body, ink, 0, 0.2, 0, 0.148);
    flutter.push(time => {
      const t = time + i*2.1 + d;
      body.position.set(d*(8.7 - i*1.59 + 1.3*Math.sin(t)), -2 + i*2.34 + Math.cos(1.7*t), 2.25*Math.cos(t*1.1) - 2*i);
      body.rotation.set(0.17, PI + 0.52*Math.sin(1.7*t), 0.44*Math.cos(t));
      const beat = 0.26 + 0.85*Math.sin(15*t);
      wings[0].rotation.y = beat;
      wings[1].rotation.y = -beat;
    });
  }
  const pose = K.rig(root, 'Moon moths');
  let t = 0;
  w.tick.push(dt => {
    t += dt;
    for (const move of flutter) move(t);
    pose();
  });
}

export function loft(w, barn) {
  const K = kit(), { box, bead, tube, pole } = K;
  const root = group(barn, 0, 17.4, -21.1, PI);
  const chick = group(root, 0, 0, 0.16);
  chick.scale.setScalar(1.21);
  const wave = passenger(chick, K, '#ffcf44', mint);
  box(root, '#713a23', 0, -0.09, 0, 5.6, 0.28, 2.15);
  for (const s of sides) {
    pole(root, '#633939', [2.25*s,-1.24,-0.73], [2.25*s,-0.2,0.81], 0.14);
    for (let j = 0; j < 7; j++) {
      const x = s*(1.08 + j*0.21);
      pole(root, j%2 ? gold : '#f58a36', [x,0,-0.3], [x*1.13,0.55+0.24*Math.sin(j*4),0.36], 0.095);
    }
  }
  // Swing the brass bell on its pin with a delayed clapper.
  pole(root, ink, [0,0,0.78], [0,-0.58,0.78], 0.078);
  const bell = group(root, 0,-0.48,0.78);
  bead(bell, gold, 0,-0.57,0,0.55,0.64,0.55);
  tube(bell, '#e88d25', 0,-0.89,0,0.61,0.39,0.61);
  tube(bell, gold, 0,-1.08,0,0.77,0.19,0.77);
  const clapper = group(bell, 0,-0.96,0);
  bead(clapper, '#8b4227', 0,-0.32,0,0.22);
  const pose = K.rig(root, 'loft greeter');
  let excitement = 0;
  w.tick.push(dt => {
    const t = w.race?.time ?? 0;
    const near = w.race?.racers.some(r => !r.done && Math.hypot(r.x-barn.position.x,r.z-barn.position.z) < 80);
    excitement = Math.min(1, Math.max(0, excitement + dt*(near ? 4 : -2)));
    wave(t, excitement);
    bell.rotation.z = 0.52 * excitement * Math.sin(t * 6);
    clapper.rotation.z = 0.61 * excitement * Math.sin(t*6 - 1.4);
    pose();
  });
}

// The scatterer may have shifted a toaster to fit. Parent both slices to
// the final appliance transform and pop them in the centres of its slots.
export function breakfast(w) {
  const pieces = [];
  for (const b of w.scatter.map.values()) {
    if (b.name !== 'toaster') continue;
    for (const matrix of b.m) {
      const g = group(w.scene);
      matrix.decompose(g.position, g.quaternion, g.scale);
      for (const d of sides) {
        const toast = makeProp('toast');
        toast.position.set(0, 6, d*1.8);
        g.add(toast);
        pieces.push(toast);
      }
    }
  }
  let t = 0;
  w.tick.push(dt => {
    t += dt;
    pieces.forEach((slice, i) => {
      const phase = (t + Math.floor(i/2)*2.1 + i%2*0.14) % 4.8;
      const u = Math.min(1, phase/1.36);
      const lift = 4*u*(1-u);
      slice.position.y = 5.95 + lift*9 + 2.8*Math.min(u, 1, Math.max(0, (4.55-phase)*1.4));
      slice.rotation.z = (i%2 ? 1 : -1)*0.24*Math.max(0, lift-0.55);
    });
  });
}

// Only redraw the stadium screen when its message or the leader changes.
export function scoreScreen(w, texture) {
  const ctx = texture.image.getContext('2d');
  let last = '';
  w.tick.push(() => {
    const race = w.race;
    if (!race || race.phase !== 'race') return;
    const first = race.order[0] ?? race.racers.find(r => r.rank === 0);
    if (!first) return;
    const lap = Math.max(1, first.lap);
    const title = first.done ? 'WINNER' : lap === race.laps ? 'FINAL LAP' : 'LAP ' + lap + ' / ' + race.laps;
    const code = title + first.spec.id;
    if (last === code) return;
    last = code;
    const c = ctx, color = first.spec.color;
    const fill = c.createLinearGradient(0,0,920,540);
    fill.addColorStop(0, '#100f39'); fill.addColorStop(1, '#5d1457');
    c.fillStyle = fill; c.fillRect(0,0,1024,540);
    for (const d of sides) {
      for (let i=0; i<12; i++) for (let j=0; j<2; j++) {
        c.fillStyle = (i+j)%2 ? color : cream;
        c.fillRect((d<0 ? 0 : 934) + j*45, i*45,45,45);
      }
    }
    c.fillStyle = gold; c.fillRect(110,216,804,10);
    c.textAlign = 'center'; c.lineJoin = 'round';
    c.fillStyle = '#ffdf62'; c.font = '124px "Bowlby One", sans-serif'; c.fillText(title,512,170,790);
    c.font = '125px "Bowlby One", sans-serif';
    c.fillStyle = cream; c.fillText(first.spec.name.toUpperCase(),512,395,790);
    c.fillStyle = color; c.fillRect(190,457,169,17); c.fillRect(665,457,169,17);
    c.fillStyle = cream; c.font = '44px "Bowlby One", sans-serif';
    c.fillText(first.done ? 'FINISH' : 'LEADER',512,482,274);
    texture.needsUpdate = true;
  });
}
