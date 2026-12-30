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
  batch(g, 'barn trim');
}

export function kitchenLabels(w) {
  const k = kit();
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
  const root = group(log), { ball, pole, cone, batch } = kit();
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
