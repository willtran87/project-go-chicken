import { paint, gold, cream, ink, red, PI, TAU, sides } from './tour-kit.js';
import { disc, polygon, badge, star, lettering, rivets } from './detail-art.js';

export const masonry = () => paint(512, 512, c => {
  c.fillStyle = '#a96039';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) for (let j = -1; j < 8; j++) {
    const x = j * 64 + 32 * (i % 2), y = i * 32;
    c.fillStyle = '#ffe199';
    c.beginPath();
    c.roundRect(x + 1, y + 1, 62, 30, 4);
    c.fill();
    c.fillStyle = ['#ffc579', '#f8b55c', '#ef9f50', '#ffcc83'][(i + j * j + 2 * j + 4) % 4];
    c.fillRect(x + 2, y + 4, 60, 26);
  }
  for (let i = 0; i < 8; i++) {
    const x = 32 + i * 64;
    for (const [r, color] of [[19, '#ffebbb'], [15, '#b4573c'], [12, ink]]) {
      disc(c, color, x, 130, r);
      c.fillRect(x - r, 130, 2 * r, 70 + r * 0.85);
    }
    c.fillStyle = gold;
    c.fillRect(x - 2, 122, 4, 84);
    c.fillRect(x - 12, 154, 24, 4);
  }
});

export const stripedRoof = (a, b, sections) => paint(512, 256, c => {
  for (let j = 0; j < sections; j++) {
    const w = 512 / sections;
    c.fillStyle = j % 2 ? a : b;
    c.fillRect(j * w, 0, w + 1, 256);
    c.fillStyle = '#2c184333';
    c.fillRect(j * w, 0, w / 7, 256);
    star(c, (j + 0.5) * w, 211, 13, j % 2 ? b : a);
  }
  for (const y of [179, 237]) {
    c.fillStyle = gold;
    c.fillRect(0, y, 512, 7);
  }
});

export const dial = () => paint(256, 256, c => {
  disc(c, ink, 128, 128, 127);
  disc(c, '#faf6ed', 128, 128, 114);
  c.translate(128, 128);
  for (let j = 0; j < 24; j++) {
    c.rotate(TAU / 24);
    c.fillStyle = j < 5 ? red : ink;
    c.fillRect(-3, -110, 6, j % 3 ? 12 : 21);
  }
  disc(c, '#7284a0', 0, 0, 77);
  disc(c, '#d5ecf1', 0, -5, 70);
  c.rotate(0.68);
  c.fillStyle = ink;
  c.fillRect(-7, -75, 14, 74);
});

export const suds = () => paint(512, 512, c => {
  disc(c, '#13619a', 256, 256, 253);
  disc(c, '#16bfca', 256, 256, 231);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4, x = 256 + Math.sin(a) * 190, y = 256 + Math.cos(a) * 190, r = 15 + j * 1.87;
    disc(c, '#d6fcff', x, y, r);
    disc(c, '#87deff', x, y, r * 0.88);
    disc(c, '#fff', x - r * 0.38, y - r * 0.38, r * 0.18);
  }
  lettering(c, 'SUPER', 256, 182, 339, 90);
  lettering(c, 'SUDS', 256, 296, 435, 130, '#ffe12f');
  star(c, 137, 378, 36);
  star(c, 376, 116, 28);
});

export const marquee = () => paint(1024, 256, c => {
  c.fillStyle = '#7c1849';
  c.fillRect(0, 0, 1024, 256);
  for (let j = 0; j < 12; j++) {
    const x = 1024 * j / 12;
    c.fillStyle = j % 2 ? '#ef4062' : '#bb284f';
    c.fillRect(x, 0, 86, 256);
    c.fillStyle = '#5b1656';
    c.beginPath();
    c.roundRect(x + 8, 36, 70, 240, 35);
    c.fill();
    for (const s of sides) {
      const u = x + 43 + s * 35;
      polygon(c, '#eb3677', [[u, 35], [u - s * 34, 44], [u - s * 9, 160], [u - s * 22, 256], [u, 256]]);
      disc(c, gold, u - s * 5, 160, 5, 11);
    }
    star(c, x + 43, 102, 17);
  }
  for (const y of [6, 22]) rivets(c, 8, y, 64, 16, 5);
});

export const fossils = () => paint(256, 512, c => {
  polygon(c, '#ffc45e', [[0,0],[256,0],[256,512],[128,443],[0,512]]);
  polygon(c, '#51235c', [[9,0],[247,0],[247,493],[128,426],[9,493]]);
  c.strokeStyle = '#f5a64f';
  c.lineWidth = 6;
  for (let j = 0; j < 3; j++) {
    const x = j === 1 ? 156 : 99, y = 96 + j * 128;
    disc(c, cream, x, y, 32, 31);
    for (let i = -1; i <= 1; i++) disc(c, cream, x + i * 33, y - 42 + Math.abs(i) * 13, 12, 27, i * 0.67);
  }
  for (const x of [23,233]) c.strokeRect(x, 19, 1, 426);
});

export const sail = () => paint(512, 512, c => {
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? '#fff1c0' : '#f3d699';
    c.fillRect(i * 32, 0, 32, 512);
  }
  for (const y of [18, 36, 465, 483]) {
    c.fillStyle = '#9c2837';
    c.fillRect(0, y, 512, 10);
  }
  for (const x of [128,384]) {
    disc(c, '#ad2839', x, 252, 76, 110);
    badge(c, x, 252, 75, '#254355');
  }
});

export const spaceport = () => paint(1024, 512, c => {
  for (let j = 0; j < 16; j++) {
    const x = j * 64;
    c.fillStyle = j % 2 ? '#494075' : '#615695';
    c.fillRect(x, 0, 64, 512);
    c.fillStyle = '#34274f';
    c.fillRect(x, 0, 4, 512);
    for (let i = 0; i < 3; i++) {
      const y = 110 + i * 133;
      c.fillStyle = '#171734';
      c.beginPath();
      c.roundRect(x + 9, y, 49, 94, 8);
      c.fill();
      for (let k = 0; k < 4; k++) {
        c.fillStyle = (i + j + k) % 3 ? '#235586' : k === 2 ? '#ff94cc' : '#65ffe6';
        c.fillRect(x + 15, y + 9 + k * 20, 36, 14);
      }
      rivets(c, x + 12, y + 109, 3, 19, 3);
    }
    c.fillStyle = '#82eef1';
    c.fillRect(x + 7, 52, 50, 10);
  }
}, { unlit: true });

export const planet = (cool = false) => paint(512, 256, c => {
  const palette = cool ? ['#60dbee', '#5782d8', '#4953ba', '#4888dd', '#80e9ff']
    : ['#f7a3b5', '#be68ba', '#8e5bbd', '#ea81aa', '#fdc3a7'];
  c.fillStyle = cool ? '#374db5' : '#9858b5';
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 18; i++) {
    c.fillStyle = palette[i % 5];
    c.beginPath();
    for (let x = 0; x <= 512; x += 4) c.lineTo(x, 12 * i + 21 + Math.sin(x * TAU / 256 + i * 0.42) * 8 + 2 * Math.sin(x * TAU / 64));
    c.lineTo(512, 256);
    c.lineTo(0, 256);
    c.fill();
  }
  disc(c, cool ? '#b0faff' : '#ffb8b0', 313, 146, 52, 14, 0.16);
  disc(c, cool ? '#395ac4' : '#b9417b', 313, 146, 34, 9, 0.16);
  disc(c, palette[4], 309, 144, 19, 4, 0.16);
});

export const nightMail = () => paint(1024, 128, c => {
  c.fillStyle = '#162d43';
  c.fillRect(0, 0, 1024, 128);
  for (const y of [2, 118]) {
    c.fillStyle = gold;
    c.fillRect(0, y, 1024, 8);
  }
  for (const x of [111,913]) {
    c.fillStyle = cream;
    c.fillRect(x - 55, 30, 110, 68);
    polygon(c, '#993535', [[x - 55,30],[x,82],[x + 55,30],[x,67]]);
    disc(c, red, x, 72, 12);
  }
  lettering(c, 'NIGHT MAIL', 512, 68, 606, 88, gold);
});
