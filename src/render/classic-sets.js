import { group, kit, paint, red, cream, gold, ink, PI, sides } from './tour-kit.js';
import { disc, lettering, polygon, star, badge, bunting, rivets } from './detail-art.js';

// Reuse the final placement (including the shifts made by World.site) so
// labels, mouldings and pennants stay attached to every copy of a prop.
function dressCopies(w, k, name, add) {
  const root = group(w.statics);
  for (const batch of w.scatter.map.values()) {
    if (batch.name !== name) continue;
    for (const matrix of batch.m) {
      const g = group(root);
      matrix.decompose(g.position, g.quaternion, g.scale);
      add(g, k);
    }
  }
  k.batch(root, name + ' trim');
}

export function barnDetails(barn) {
  const g = group(barn);
  const { panel, box, batch } = kit();
  const flags = bunting([red, gold, '#168979', '#ec6525']);
  const crest = paint(512, 256, c => badge(c, 256, 137, 134));
  for (const s of sides) {
    const end = group(g, 0, 0, s * 20, s === 1 ? 0 : PI);
    panel(end, flags, 0, 12, 0.88, 17.2, 2.54, 1);
    for (const x of sides) {
      panel(end, crest, x * 6.5, 17.25, 0.47, 7.5, 3.75, 1);
      for (const y of [2, 10.5]) {
        box(end, '#432d31', x * 9.8, y, 1.4, 2.1, 0.33, 0.12);
        box(end, gold, x * 10.45, y, 1.51, 0.18, 0.18, 0.12);
      }
    }
    panel(g, flags, s * 13.05, 10.68, 0, 38, 3, 1, 0, -s * PI / 2);
  }
  // Cupola and weather vane on the ridge.
  box(g, cream, 0, 26.9, 0, 4.7, 3.7, 4.7);
  for (let i = 0; i < 4; i++) {
    const face = group(g, 0, 26.85, 0, i * PI / 2);
    for (let j = -1; j <= 1; j++) box(face, '#784438', 0, 0.64 * j, 2.37, 3.6, 0.39, 0.22, 0.35);
    box(face, '#9e3033', 0, 2.6, 1.33, 5.6, 0.42, 3.46, 0.7);
  }
  box(g, ink, 0, 31.6, 0, 0.18, 3.7, 0.18);
  box(g, gold, 0, 32.7, 0, 5, 0.22, 0.2);
  for (const s of sides) box(g, gold, 1.97, 32.7 + s * 0.35, 0, 1.34, 0.25, 0.23, 0, 0, -s * 0.57);
  stables(g, { panel, box });
  batch(g, 'barn trim');
}

export function kitchenLabels(w) {
  const k = kit();
  pantry(w, k);
  const cereal = paint(512, 256, c => {
    c.fillStyle = '#c91637';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 14; i++) {
      const a = PI * i / 7;
      polygon(c, '#ef4439', [[256,128], [256 + Math.sin(a) * 310, 128 + Math.cos(a) * 310],
        [256 + Math.sin(a + 0.21) * 310, 128 + Math.cos(a + 0.21) * 310]]);
    }
    for (const x of [52, 460]) star(c, x, 66, 31);
    lettering(c, 'COOP', 256, 78, 314, 97);
    lettering(c, 'LOOPS', 256, 176, 458, 108, '#ffdc42');
  });
  const side = paint(256, 512, c => {
    c.fillStyle = cream;
    c.fillRect(0, 0, 256, 512);
    lettering(c, 'CRUNCH', 128, 46, 208, 45, ink, cream);
    for (let i = 0; i < 6; i++) {
      const y = 112 + i * 48;
      disc(c, ['#cf4432', gold, '#238776'][i % 3], 42, y, 16);
      disc(c, cream, 42, y, 7);
      c.fillStyle = ink;
      c.fillRect(75, y - 11, 128 - 8 * (i % 3), 7);
      c.fillRect(75, y + 3, 95 + (i % 2) * 46, 6);
    }
    for (let x = 28; x < 226; x += 7) c.fillRect(x, 408, 2 + x % 5, 69);
  });
  dressCopies(w, k, 'cereal', (g, { panel }) => {
    panel(g, cereal, 0, 16.6, 2.62, 12.9, 5.95, 1);
    panel(g, cereal, 0, 14.5, -2.56, 13.2, 6.7, 1, 0, PI);
    for (const s of sides) panel(g, side, 7.54 * s, 10, 0, 4.42, 11, 1, 0, s * PI / 2);
  });
  const milk = paint(256, 256, c => {
    disc(c, '#155dac', 128, 128, 126);
    disc(c, cream, 128, 128, 114);
    disc(c, '#168bd6', 128, 128, 104);
    for (const x of [93,128,163]) star(c,x,65, x === 128 ? 19 : 12);
    lettering(c, 'MILK', 128, 124, 202, 67);
    lettering(c, 'FRESH', 128, 178, 128, 28);
  });
  dressCopies(w, k, 'milk', (g, { panel }) => {
    for (const s of sides) {
      panel(g, milk, s * 3.55, 8.1, 0, 6.1, 6.1, 1, 0, s * PI / 2);
      panel(g, milk, 0, 8.1, s === 1 ? 3.83 : -3.55, 6.1, 6.1, 1, 0, s === 1 ? 0 : PI);
    }
  });
  const spine = paint(1024, 128, c => {
    c.fillStyle = '#213d69';
    c.fillRect(0, 0, 1024, 128);
    for (const x of [16,30,128,896,994,1008]) {
      c.fillStyle = gold;
      c.fillRect(x, 0, 5, 128);
    }
    for (const x of [80,944]) star(c, x, 64, 37);
    lettering(c, 'BREAKFAST CLASSICS', 512, 68, 706, 73);
  });
  dressCopies(w, k, 'book', (g, { panel }) => panel(g, spine, -9.19, 1.5, 0, 24.5, 2.6, 1, 0, -PI / 2));
}

export function forestDetails(log) {
  const root = group(log), k = kit(), { ball, pole, cone, batch } = k;
  lanternGrove(root, k);
  // Follow the irregular cut ends of the log. Tapered clusters form a
  // canopy of hanging moss and firefly lamps above the running line.
  for (const end of sides) {
    let last;
    for (let i = 0; i <= 28; i++) {
      const a = 0.26 + (PI - 0.52) * i / 28;
      const z = end * (17 + 1.2 * Math.sin(4 * a) + 0.7 * Math.sin(9 * a + 1));
      const x = 11.25 * Math.cos(a), y = 6.4 + 11.25 * Math.sin(a);
      if (last) pole(root, '#183552', last, [x, y, z], 0.27);
      last = [x,y,z];
      ball(root, i % 2 ? '#24705d' : '#379b80', x, y, z, 1.14, 0.8, 1.05);
      const h = 0.9 + 2.5 * Math.sin(i * 5.25) ** 2;
      pole(root, '#246050', last, [x, y - h, z], 0.1);
      for (const s of sides) ball(root, '#46bd88', x + s * 0.27, y - h * 0.7, z, 0.22, 0.63, 0.25, 0, 0, s * 0.6);
      if (i % 3 === 1) {
        ball(root, '+#7dffe7', x, y - h, z, 0.39, 0.58, 0.39);
        cone(root, '#cb62b3', x, y - h + 0.34, z, 0.69, 0.83, 0.69);
      }
    }
  }
  batch(root, 'forest canopy', true);
}

export function stadiumDetails(w, statue) {
  const k = kit();
  const pennant = paint(256, 512, c => {
    polygon(c, gold, [[0,0],[256,0],[256,422],[128,512],[0,422]]);
    polygon(c, '#71386d', [[10,0],[246,0],[246,416],[128,498],[10,416]]);
    for (let j = 0; j < 3; j++) {
      const y = 310 + j * 44;
      polygon(c, j === 1 ? red : gold, [[10,y],[128,y+66],[246,y],[246,y+22],[128,y+88],[10,y+22]]);
    }
    star(c, 128, 70, 34);
    badge(c, 128, 204, 76);
  });
  dressCopies(w, k, 'pillar', (g, { box, panel }) => {
    for (const y of [3.5, 18.3, 19.5]) box(g, gold, 0, y, 0, 4.67, 0.51, 4.67);
    for (const s of sides) {
      box(g, ink, 0, 17.7, 2.29 * s, 5.4, 0.28, 0.31);
      panel(g, pennant, 0, 13.5, 2.36 * s, 4.15, 8.4, 1, 0, s === 1 ? 0 : PI);
    }
  });
  const plaque = paint(512, 256, c => {
    for (const [pad, color] of [[0, ink], [6, gold], [13, '#362854']]) {
      c.fillStyle = color;
      c.fillRect(pad, pad, 512 - 2 * pad, 256 - 2 * pad);
    }
    for (const y of [25, 231]) rivets(c, 25, y, 2, 462, 8);
    for (const s of sides) {
      star(c, 256 + s * 148, 156, 32);
      star(c, 256 + s * 198, 127, 19, cream);
    }
    badge(c, 256, 142, 111);
  });
  const base = group(statue);
  for (const s of sides) {
    k.panel(base, plaque, 0, 3, 8.035 * s, 9.2, 4.6, 1, 0, s > 0 ? 0 : PI);
    k.panel(base, plaque, 6.035 * s, 3, 0, 9.2, 4.6, 1, 0, s * PI / 2);
  }
  k.batch(base, 'statue crest');
  const pennants = bunting([red, '#138fb0', '#db3877', '#693bb7']);
  const frieze = paint(1024, 128, c => {
    c.fillStyle = '#922446';
    c.fillRect(0, 0, 1024, 128);
    for (const x of [0, 342, 683, 1024]) for (const s of sides) {
      for (let j = 0; j < 5; j++) {
        const a = x + s * (68 + 19 * j);
        polygon(c, j % 2 ? cream : gold, [[a,24], [a+11*s,24], [a+30*s,64], [a+11*s,104], [a,104], [a+19*s,64]]);
      }
    }
    for (const y of [4, 124]) rivets(c, 8, y, 32, 32, 4);
  });
  dressCopies(w, k, 'stand', (g, { panel, box }) => {
    panel(g, frieze, 0, 2.1, 1.05, 23.9, 2.7, 1);
    panel(g, pennants, 0, 25.4, -25.05, 24, 3.62, 1);
    for (const y of [25.4, 27.15]) box(g, gold, 0, y, -25.18, 24, 0.28, 0.28);
    for (let j = 0; j < 8; j++) box(g, j % 2 ? '#ab85c4' : '#8472aa', 0, 4.17 + j * 2, -0.45 - j * 3, 23.9, 0.19, 0.18);
  });
}

// The inner wall is visible for most of the run through the barn.
function stables(g, { panel, box }) {
  const window = paint(256, 256, c => {
    const light = c.createLinearGradient(0, 0, 0, 256);
    light.addColorStop(0, '#f29144');
    light.addColorStop(1, '#ffedab');
    c.fillStyle = light;
    c.fillRect(0, 0, 256, 256);
    for (let i = -2; i < 4; i++)
      polygon(c, '#fff9ca55', [[i*85,0],[i*85+43,0],[i*85-84,256],[i*85-127,256]]);
    c.strokeStyle = '#653129';
    c.lineWidth = 18;
    c.strokeRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) {
      c.fillStyle = '#934528';
      c.fillRect(122, 0, 12, 256);
      c.translate(256, 0);
      c.rotate(PI / 2);
    }
  }, { unlit: true });
  const straw = paint(256, 128, c => {
    c.fillStyle = '#d1872f';
    c.fillRect(0, 0, 256, 128);
    for (let j = 0; j < 550; j++) {
      c.fillStyle = ['#ffdb65','#f6ad37','#a95a28'][j % 3];
      c.fillRect(j * 29 % 259, (j * 91 + j * j) % 127, 8 + j % 31, 3);
    }
    for (const x of [54, 202]) {
      c.fillStyle = '#70412a';
      c.fillRect(x, 0, 9, 128);
      c.fillStyle = '#a95837';
      c.fillRect(x, 0, 4, 128);
    }
  });
  for (const s of sides) {
    const wall = group(g, s * 13, 0, 0, -s * PI / 2);
    for (const x of [-13, 0, 13]) {
      box(wall, cream, x, 7.1, 0, 5, 5, 0.6);
      panel(wall, window, x, 7.1, 0.34, 4.48, 4.48, 1);
      box(wall, '#d38a54', x, 4.6, 0.35, 5.6, 0.45, 1.3);
    }
    for (const x of [-19, -6.5, 6.5, 19]) {
      box(wall, '#874028', x, 6.4, 0.3, 0.76, 13, 1);
      for (const d of sides) box(wall, '#a8562f', x + d * 1.32, 10.8, 0.31, 0.51, 4.35, 0.62, 0, 0, -d * 0.76);
    }
    for (let i = -2; i <= 2; i++) {
      box(wall, straw, i * 5.2, 1.17, 1.92, 5.09, 2.6, 2.8);
      if (i === s || i === -s * 2) box(wall, straw, i * 5.2 + 0.2, 3.68, 1.92, 4.8, 2.4, 2.68, 0, 0.08);
    }
  }
}

// A Delft tile frieze, gallery flower boxes and lanterns. The decoration
// stays on the fixed stonework, behind the moving sails.
export function millDetails(mill) {
  const k = kit(), root = group(mill);
  const tiles = paint(1024, 128, c => {
    c.fillStyle = '#175578';
    c.fillRect(0, 0, 1024, 128);
    for (let x = 64; x < 1024; x += 128) {
      c.fillStyle = '#fff3d6';
      c.fillRect(x - 62, 2, 124, 124);
      for (const d of sides) {
        for (const s of sides) disc(c, '#2c7596', x + d * 52, 64 + s * 52, 7);
        disc(c, '#197484', x + 19 * d, 84, 10, 28, d * 0.85);
      }
      disc(c, '#d73736', x, 49, 26, 19);
      for (let i = -1; i <= 1; i++) disc(c, i ? '#d73736' : '#ff7147', x + i * 16, 39, 10, 22, i * 0.46);
    }
  });
  for (const d of sides) {
    const g = group(root, 0, 0, 7 * d, d > 0 ? 0 : PI);
    for (const s of sides) {
      k.panel(g, tiles, s * 7.2, 13.12, 0.86, 14.4, 1.36, 1);
      k.box(g, '#833e32', s * 9.2, 14.21, 0.91, 8.7, 0.93, 0.99);
      k.box(g, gold, s * 9.2, 14.56, 1.42, 8.7, 0.16, 0.08);
      for (let i = 0; i < 11; i++) {
        const x = s * (5.38 + i * 0.77), y = 14.88 + 0.33 * Math.cos(i * 2.6);
        k.ball(g, i % 2 ? '#50984a' : '#266f53', x, 14.72, 1, 0.65, 0.52, 0.56);
        k.ball(g, [red, '#ff8132', '#ffe677'][i % 3], x, y + 0.4, 1.22, 0.34, 0.52, 0.34, 0, 0, Math.sin(i) * 0.3);
      }
      for (let j = 0; j < 4; j++) {
        const a = 0.15 + j * 0.37;
        k.box(g, '#bf6233', s * 10.35 * Math.cos(a), 4.2 + 7.25 * Math.sin(a), 0.69, 0.7, 0.7, 0.14, 0, 0, PI / 4);
      }
    }
  }
  for (const s of sides) for (let j = -1; j <= 1; j++) {
    k.box(root, '#572e32', s * 9.29, 4.54, j * 5, 0.52, 1.95, 1.13);
    k.box(root, '+#ffb734', s * 9, 4.54, j * 5, 0.35, 1.38, 0.78);
  }
  k.batch(root, 'mill joinery');
}

// Wall-mounted shelves behind the table. The preserves, plates and pans
// share their geometry across the entire room, including the stove wall.
function pantry(w, k) {
  const root = group(w.statics), { box, tube, ball } = k;
  const wood = '#9c5135', cherry = '#bd353d', china = '#ffebcd', jade = '#20767b';
  const glaze = [cherry, jade, '#ec9f31', '#443559'];
  for (const [x, z, angle, count] of [[431, 0, -PI/2, 5], [102, -329, 0, 5], [-87, 329, PI, 2], [310, 329, PI, 2]]) {
    const wall = group(root, x, 0, z, angle);
    for (let i = 0; i < count; i++) {
      const g = group(wall, (i - (count - 1)/2) * 110, 0, 0);
      box(g, wood, 0, 44, 13, 110, 5, 28);
      box(g, '#f2b96c', 0, 44, 27.1, 110, 2.8, 0.7);
      for (const s of sides) {
        box(g, wood, s * 42, 32, 11, 4, 29, 4, 0.77);
        box(g, jade, s * 42, 28, 1.7, 6, 31, 3);
      }
      for (let j = -1; j <= 1; j++) {
        const a = group(g, j * 31, 46.5, 13);
        const color = glaze[(i + j + 2) % 4];
        if ((i + j) % 3 === 0) {
          for (let t = 0; t < 5; t++) tube(a, t % 2 ? jade : china, 0, 1.5 + 2.8 * t, 0, 13, 2.8, 13);
          tube(a, cherry, 0, 19, 0, 7, 10, 7);
          tube(a, china, 0, 24, 0, 7.2, 1.2, 7.2);
        } else {
          const h = 17 + (i - j + 2) % 4 * 4;
          tube(a, color, 0, h / 2, 0, 10, h, 10);
          tube(a, china, 0, h * 0.5, 0, 10.17, h * 0.42, 10.17);
          ball(a, color, 0, h * 0.5, 10.1, 3.7, 3.7, 0.65);
          tube(a, '#803934', 0, h, 0, 10.8, 3.5, 10.8);
          ball(a, gold, 0, h + 3, 0, 2.9, 2.2, 2.9);
        }
      }
      if (i % 2) {
        box(g, '#724031', 0, 32, 7, 68, 2, 3);
        for (let j = -1; j <= 1; j++) {
          const h = j === 0 ? 12 : 8.5;
          box(g, ink, j * 24, 22, 8, 3, 23, 2);
          tube(g, '#ab512c', j * 24, 7, 9, h, 4, h, PI / 2);
          tube(g, '#ffb960', j * 24, 7, 11, h * 0.83, 0.9, h * 0.83, PI / 2);
          tube(g, '#cb6733', j * 24, 7, 11.5, h * 0.75, 1, h * 0.75, PI / 2);
        }
      }
    }
  }
  k.batch(root, 'pantry');
  for (const o of root.children) o.castShadow = false;
}

function lanternGrove(root, { ball, pole, cone, box }) {
  // The glow-worm trail winds through the hollow. Follow the trunk radius
  // so the glowing caps and stems grow out of the wood.
  for (let i = 0; i <= 46; i++) {
    const z = i * 0.68 - 15.64;
    const a = PI / 2 + 0.89 * Math.sin(i * 0.32);
    const x = Math.cos(a), y = Math.sin(a);
    ball(root, '+#88ffe0', x * 9.65, 6.4 + y * 9.65, z, 0.09 + (i%4)*0.04);
    if (i % 2) continue;
    for (const s of sides) {
      const u = 4.9 + 1.6 * Math.sin(s * 1.52 + i * 0.43);
      const r = Math.sqrt(10.5 ** 2 - (u - 6.4) ** 2);
      const h = 0.6 + 0.2 * Math.cos(i * 1.7);
      ball(root, i % 4 ? '#bf4972' : '#645091', r * s, u, z, 1.2, h, 0.95);
      ball(root, i % 4 ? '+#ff9879' : '+#63f4cd', (r - 0.12) * s, u - h * 0.42, z, 1.13, h * 0.43, 0.94);
    }
  }
  for (const s of sides) {
    const door = group(root, 0, 0, s * 17.7, s > 0 ? 0 : PI);
    for (let i = -3; i <= 3; i++) {
      const h = 17.1 - i * i * 0.28;
      const d = group(door, i * 2.72, h, 0);
      const l = i ? 1.7 + 0.9 * (i % 2 === 0) : 4;
      pole(d, '#296964', [0, 0.8, 0], [0, -l, 0], 0.085);
      box(d, gold, 0, -l, 0, 1.42, 1.42, 0.27, 0, 0, PI / 4);
      box(d, '+#6dffea', 0, -l, 0, 1.06, 1.06, 0.32, 0, 0, PI / 4);
      cone(d, gold, 0, -l - 1.1, 0, 0.23, 0.76, 0.23, PI);
    }
  }
}
