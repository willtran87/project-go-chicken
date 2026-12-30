import { paint, PI, TAU, gold, cream, ink, red, sides } from './tour-kit.js';
import { disc, polygon, rivets, star } from './detail-art.js';

// Painted once at course creation. Each material covers every copy of a
// landmark, with the reflections and tiny fittings in the colour map.
function wash(c, colors, height, width = 512) {
  const light = c.createLinearGradient(0, 0, 0, height);
  colors.forEach((color, i) => light.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = light;
  c.fillRect(0, 0, width, height);
}

export const topiary = () => paint(512, 256, c => {
  wash(c, ['#cdf051', '#57bb47', '#14765a', '#0c574d'], 256);
  for (let i = 0; i < 260; i++) {
    const x = i * 181 % 512, y = (i * i * 31 + i * 7) % 256;
    for (const s of sides) {
      disc(c, '#24533838', x + s * 5, y + 4, 5, 10, 0.8 * s);
      disc(c, '#daff8e50', x + s * 5, y, 5, 10, 0.8 * s);
    }
    if (i % 11 === 2 && y > 42 && y < 205) {
      for (let j = 0; j < 5; j++) disc(c, i%2 ? '#ff80a1' : cream, x + Math.sin(j*TAU/5)*6, y + Math.cos(j*TAU/5)*6, 5);
      disc(c, gold, x, y, 4);
    }
  }
});

export const porthole = foreground => paint(512, 512, c => {
  c.translate(256, 256);
  const window = c.createRadialGradient(14, 35, 8, 0, 0, 247);
  window.addColorStop(0, '#4ebede');
  window.addColorStop(0.82, '#205694');
  window.addColorStop(1, '#122654');
  if (!foreground) disc(c, window, 0, 0, 251);
  c.beginPath();
  c.arc(0, 0, 241, 0, TAU);
  c.clip();
  if (!foreground) for (let j = 0; j < 3; j++) {
    c.save();
    c.rotate(j * 2.1 + 0.42);
    c.translate(0, -129);
    polygon(c, ['#ff6991', '#ffba35', '#86e1ff'][j], [[-42,-65],[-17,-72],[0,-60],[17,-72],[42,-65],[81,-37],[60,-5],[43,-16],[48,61],[-48,61],[-43,-16],[-60,-5],[-81,-37]]);
    for (const y of [26, 42]) {
      c.fillStyle = cream;
      c.fillRect(-46, y, 92, 8);
    }
    star(c, 0, -14, 21, cream);
    c.restore();
  }
  if (!foreground) return;
  for (let i = 0; i < 57; i++) {
    const x = i * 113 % 500 - 250, y = i * 47 % 228 + 57 + Math.sin(x / 47) * 39;
    const r = 23 + i % 22;
    disc(c, '#d5fcff', x, y, r);
    disc(c, i%2 ? '#4aafea' : '#25cbd5', x, y + 4, r - 5);
    disc(c, '#fff', x - 9, y - 10, 7, 4, -0.59);
  }
  for (const a of [-2.91, -2.13, 0.03]) {
    c.beginPath();
    c.arc(0, 0, 203, a, a + 0.55);
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.strokeStyle = '#e1faffaa';
    c.stroke();
  }
  polygon(c, '#ffffff38', [[-260,-70], [69,-245], [190,-157], [-197,82]]);
  polygon(c, '#ffffff38', [[-210,103],[200,-150],[220,-114],[-190,148]]);
});

export const pine = () => paint(512, 256, c => {
  wash(c, ['#a6d5f1', '#faffff', '#baeaff'], 256);
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 78;
    for (const [offset, color] of [[10,'#447ca2'],[4,'#91bdd7'],[0,'#f4ffff']]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 512; x += 4) {
        const h = Math.sin(x * TAU / 128 + i) * 11 + Math.sin(x * TAU / 64 + i*3) * 6;
        c.lineTo(x, y + h + 38 + offset);
      }
      c.lineTo(512, y);
      c.fill();
    }
  }
  for (let j = 0; j < 50; j++) disc(c, '#91c1df99', j * 337 % 512, j * 83 % 256, j % 3 + 1);
});

export const ice = () => paint(512, 256, c => {
  wash(c, ['#abebff', '#529edf', '#99edff'], 256);
  for (let i = 0; i < 31; i++) {
    const x = i * 67 % 512;
    polygon(c, ['#f3ffff50','#246ec632','#7fffff4d'][i%3], [[x,0],[x+42,0],[x-52,256]]);
    if (i%3 === 0) star(c, x, i*77%256, 5, '#ffffffb0');
  }
});

export const galleryGlass = () => paint(384, 768, c => {
  wash(c, ['#582451', '#bd5745', '#542344'], 768, 384);
  // Leaded fanlight set into a brass arch, with the fossil spiral at its hub.
  for (const [r, color] of [[157, gold],[147, ink],[134, '#ffa947']]) {
    disc(c, color, 192, 230, r);
    c.fillRect(192-r, 230, r*2, 430);
  }
  for (let j = 0; j < 12; j++) {
    const a = j * PI/12;
    c.fillStyle = ['#ffa55a','#ffe490','#f0795f'][j%3];
    c.beginPath();
    c.moveTo(192,230);
    c.arc(192,230,134,PI+a+0.024,PI+a+0.24);
    c.fill();
  }
  for (let j = 0; j < 6; j++) {
    const x = 58 + j * 45;
    for (let i = 0; i < 5; i++) {
      const y = 236 + i * 84;
      c.fillStyle = i%2 ? '#ffc775' : '#ffdc94';
      c.fillRect(x, y, 42, 80);
      if (j === 0 || j === 5) polygon(c, '#b35652', [[x+21,y+5],[x+39,y+40],[x+21,y+75],[x+3,y+40]]);
    }
  }
  for (const x of [98, 186, 276]) {
    c.fillStyle = '#65314a';
    c.fillRect(x, 230, 10, 435);
  }
  disc(c, '#7b3052', 192, 237, 70);
  c.beginPath();
  for (let i = 0; i < 102; i++) c.lineTo(192 + Math.sin(i/8)*i*0.56,237 + Math.cos(i/8)*i*0.56);
  c.strokeStyle = '#ffcf5c';
  c.lineWidth = 12;
  c.stroke();
  for (const y of [36,704]) rivets(c, 12, y, 16, 24, 7);
}, { unlit: true });

export const sandstone = () => paint(512, 256, c => {
  wash(c, ['#f7a759','#d56040','#aa493c','#823439'], 256);
  for (let i = 0; i < 18; i++) {
    c.fillStyle = ['#ffc56a73','#70274342','#b34d3544'][i%3];
    c.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = i * 14 + 6 * Math.sin(x * TAU/512 + i*0.23) + 2 * Math.cos(x * TAU/128);
      c.lineTo(x, y);
    }
    for (let x = 512; x >= 0; x -= 8) c.lineTo(x, i * 14 + 9 + 4 * Math.sin(x * TAU/256));
    c.fill();
  }
  for (let j = 0; j < 90; j++) c.fillRect(j*47%512, j*j*17%256, 1 + j%4, 3 + j%33);
});

export const carriage = () => paint(256, 320, c => {
  wash(c, ['#ba4c24','#ffb641','#fff898'], 320, 256);
  for (const s of sides) {
    const x = 128 + s*105;
    polygon(c, '#a02c32', [[x-24,0],[x+24,0],[x,147],[x+24,320],[x-24,320]]);
    disc(c, gold, x, 144, 17, 8);
  }
  // Silhouettes in the lit compartments.
  for (const [x,y] of [[78,238],[179,215]]) {
    disc(c, '#653235', x, y+72, 49, 54);
    disc(c, '#653235', x, y, 35, 39);
    for (let i = -1; i <= 1; i++) disc(c, '#653235', x+i*12, y-39+i*i*6, 8, 14);
    const d = x < 128 ? 1 : -1;
    polygon(c, '#653235', [[x+d*26,y-11],[x+d*53,y+1],[x+d*26,y+8]]);
    disc(c, '#ffce50', x+d*15, y-7, 4);
  }
}, {unlit:true});

export const hull = () => paint(512, 256, c => {
  wash(c, ['#532937','#ad502e','#82322a','#38152a'], 256);
  for (let i = 0; i < 12; i++) {
    c.fillStyle = '#431c28';
    c.fillRect(0, 21*i, 512, 3);
    c.fillStyle = '#de8a4e';
    c.fillRect(0, 21*i + 4, 512, 1);
    rivets(c, (i%2)*35, 21*i+10, 8, 70, 2);
  }
  for (const y of [65,124,147]) {
    c.fillStyle = '#ffad4e';
    c.fillRect(0, y, 512, 4);
  }
});

export const airlock = () => paint(512, 256, c => {
  wash(c, ['#bafaff','#6d80c8','#282452','#121038'], 256);
  for (let i = 0; i < 12; i++) {
    const x = i * 512/12;
    c.fillStyle = '#27224d';
    c.fillRect(x, 0, 2, 256);
    c.fillRect(x+4,49,36,47);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = j===1 && i%3===0 ? '#fa5799' : '#56f7ff';
      c.fillRect(x+7, 54+j*10, 30, 5);
    }
    for (const y of [38,102,158,184]) rivets(c,x+6,y,4,10,2);
    c.fillStyle = '#e9e8ff';
    c.fillRect(x+5, 168, 34, 7);
  }
});

export const balloon = () => paint(512, 256, c => {
  for (let j = 0; j < 16; j++) {
    c.fillStyle = j % 2 ? cream : red;
    c.fillRect(j*32, 0, 32, 256);
    c.fillStyle = '#95203833';
    c.fillRect(j*32, 0, 4, 256);
    c.fillStyle = '#fffccb33';
    c.fillRect(j*32+12, 0, 8, 256);
  }
  for (const y of [37, 177]) {
    c.fillStyle = '#723055';
    c.fillRect(0,y,512,36);
    c.fillStyle = gold;
    c.fillRect(0,y+3,512,3);
    c.fillRect(0,y+30,512,3);
    for (let j = 0; j < 16; j++) star(c, 16+j*32, y+18, 11);
  }
  for (let j = 0; j < 8; j++) {
    const x = j*64+16;
    disc(c, '#842340', x, 126, 28, 40);
    disc(c, gold, x, 126, 24, 34);
    star(c, x, 126, 22, red);
  }
});

export const city = () => paint(256, 512, c => {
  wash(c, ['#20193b','#2b1449','#0e1329'], 512, 256);
  for (let i = 0; i < 10; i++) {
    const x = 5 + i*25;
    for (let j = 0; j < 32; j++) {
      const y = 8 + j*16;
      const n = (i*91 + j*137 + i*j*19) % 17;
      c.fillStyle = ['#ffbd60','#55d6fb','#f54eaa','#3a5892','#332968','#202445'][Math.min(n,5)];
      c.fillRect(x,y,17,9);
    }
    c.fillStyle = '#1b1133';
    c.fillRect(x-4, 0, 4, 512);
  }
}, {unlit:true});

export const lunarDeck = color => paint(512, 64, c => {
  c.fillStyle = color;
  c.fillRect(0,0,512,64);
  for (const x of [3,52,103,254,405,456,505]) {
    c.fillStyle = '#14132d88';
    c.fillRect(x,0,3,64);
    c.fillStyle = '#edfaff44';
    c.fillRect(x+3,0,2,64);
    for (const y of [9,53]) rivets(c, x+10, y, 1, 0, 2.5);
  }
  for (const x of [16,470]) for (let i = 0; i < 6; i++) {
    c.fillStyle = '#171939';
    c.fillRect(x,7+i*9,22,5);
  }
  c.fillStyle = '#130c243f';
  c.fillRect(0, 60, 512, 4);
});

// A continuous band of painted ripples around the underwater ruins.
export const reefStone = () => paint(256, 512, c => {
  wash(c, ['#daecb5','#5ab5af','#4f9999','#245477'], 512, 256);
  for (let i = 0; i < 12; i++) {
    const x = i*256/12;
    c.fillStyle = '#1d415b65';
    c.fillRect(x,0,5,512);
    c.fillStyle = '#fdf9b840';
    c.fillRect(x+5,0,3,512);
  }
  for (let i = 0; i < 32; i++) {
    c.beginPath();
    for (let x = 0; x <= 256; x += 4) c.lineTo(x, i*16 + 11*Math.sin(i*2.38+x*PI/64) + 5*Math.sin(x*PI/32+i*0.17));
    c.lineWidth = 1 + i%4;
    c.strokeStyle = '#cafffb44';
    c.stroke();
  }
  for (const y of [144, 336]) {
    c.fillStyle = '#1c4861';
    c.fillRect(0, y, 256, 28);
    for (let i = 0; i < 8; i++) {
      const x = i*32+16;
      polygon(c, gold, [[x-14,y+14],[x,y+4],[x+14,y+14],[x,y+24]]);
    }
  }
});
