import { paint, gold, cream, ink, sides, PI, TAU } from './tour-kit.js';

export function disc(c, color, x, y, r, h = r, a = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, h, a, 0, TAU);
  c.fill();
}

export function polygon(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fill();
}

export function lettering(c, text, x, y, w, size, fill = cream, edge = ink) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.font = size + 'px "Bowlby One", sans-serif';
  c.lineWidth = size * 0.115;
  c.strokeStyle = edge;
  c.strokeText(text, x, y, w);
  c.fillStyle = fill;
  c.fillText(text, x, y, w);
}

export function star(c, x, y, r, color = gold) {
  polygon(c, color, Array.from({ length: 10 }, (_, i) => {
    const d = i % 2 ? r * 0.48 : r;
    return [x + d * Math.sin(i * PI / 5), y - d * Math.cos(i * PI / 5)];
  }));
}

// A winged egg in team colours. Shared by the grandstand, castle and barn.
export function badge(c, x, y, size, color = '#c52c42') {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  for (const s of sides) {
    c.save();
    c.scale(s, 1);
    for (let i = 0; i < 3; i++) {
      const a = 1.3 - i * 0.32, w = 1.52 - 0.19 * i;
      polygon(c, gold, [[0, -a + 0.6], [w, -a + 0.28], [w - 0.14, -a + 0.56], [0.3, -a + 0.84]]);
    }
    c.restore();
  }
  for (const [r, col] of [[0.8, ink], [0.74, gold], [0.67, color]]) disc(c, col, 0, 0, r);
  disc(c, cream, 0, -0.02, 0.34, 0.46);
  disc(c, gold, 0, 0.09, 0.21);
  disc(c, cream, -0.065, 0.02, 0.051);
  c.restore();
}

// Long bunting with a continuous rope, stitched hems and eyelets.
export function bunting(colors) {
  return paint(1024, 128, c => {
    const y = x => 5 + 40 * Math.sin(PI * x / 1024);
    for (let i = 0; i < 16; i++) {
      const x = i * 64;
      polygon(c, '#64362d', [[x, y(x) - 4], [x + 64, y(x + 64) - 4], [x + 64, y(x + 64) + 4], [x, y(x) + 4]]);
      c.save();
      c.translate(x + 32, y(x + 32));
      c.rotate(Math.atan((y(x + 64) - y(x)) / 64));
      polygon(c, cream, [[-28, 0], [28, 0], [0, 75]]);
      polygon(c, colors[i % colors.length], [[-23, 3], [23, 3], [0, 65]]);
      for (const s of sides) disc(c, ink, 17 * s, 7, 2);
      star(c, 0, 21, 11, cream);
      c.restore();
    }
  });
}

// Painted planks or fluting share a single surface.
export function planks(base, line, count, vertical = false) {
  return paint(512, 512, c => {
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    if (vertical) c.transform(0, 1, 1, 0, 0, 0);
    for (let i = 0; i < count; i++) {
      const y = 512 * i / count;
      c.fillStyle = i % 3 ? '#11061b16' : '#fff9c916';
      c.fillRect(0, y, 512, 512 / count);
      c.fillStyle = line;
      c.fillRect(0, y, 512, 3);
      c.fillStyle = '#ffffff40';
      c.fillRect(0, y + 3, 512, 2);
      for (let j = 0; j < 4; j++) {
        disc(c, '#270a2919', (j * 171 + i * 157) % 512, y + 10 + (5 * j), 48, 1);
      }
    }
  });
}

export function rivets(c, x, y, n, step, r) {
  for (let i = 0; i < n; i++) {
    disc(c, '#28153093', x + step * i, y + r * 0.25, r);
    disc(c, '#fff6c9b3', x + step * i, y, r * 0.73);
  }
}
