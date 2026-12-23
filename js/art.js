// Pixel art for the pub: everything is drawn with fillRect on a 320x180 canvas, then scaled up.

export const W = 320, H = 180;

export const SHIRTS = ['#e8543e', '#3f8fe0', '#5bbf5b', '#f2c230', '#a45ee0', '#ef7fb5', '#40c9c0', '#ece6da'];
export const SKINS = ['#f6d2b0', '#e3ab7d', '#b9754a', '#7a4a2c'];
export const HAIR = ['#3a2416', '#d9a441', '#1b1414', '#9a4a22'];
export const HATS = ['None', 'Beanie', 'Cap', 'Top hat', 'Viking', 'Party'];

export const DRINKS = {
  lager:    { name: 'Lager',        note: 'Crisp and golden', beer: '#f2b632', foam: '#fff6dc', abv: 1 },
  stout:    { name: 'Stout',        note: 'Dark, creamy head', beer: '#2b1608', foam: '#ead7b0', abv: 1 },
  ipa:      { name: 'IPA',          note: 'Hoppy and bold',   beer: '#e88a1a', foam: '#fff0cc', abv: 1.4 },
  cider:    { name: 'Cider',        note: 'Apple, sparkling', beer: '#f5d76e', foam: '#fffbe8', abv: 0.9 },
  zero:     { name: 'Zero lager',   note: '0.0%, same taste', beer: '#f2c04a', foam: '#ffffff', abv: 0 },
  lemonade: { name: 'Lemonade',     note: '0.0%, homemade',   beer: '#f6ea8c', foam: '#ffffff', abv: 0 },
};

// 3x5 pixel font for signs inside the world
const F = {
  A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',
  G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',
  M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',
  S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',
  Y:'101101010010010',Z:'111001010100111',0:'111101101101111',1:'010110010010111',2:'110001010100111',3:'110001010001110',
  4:'101101111001001',5:'111100110001110',6:'011100110101010',7:'111001010010010',8:'010101010101010',9:'010101011001110',
  '/':'001001010100100','!':'010010010000010','?':'110001010000010','.':'000000000000010',':':'000010000010000','-':'000000111000000',
};
export function text3(ctx, str, x, y, col, scale = 1) {
  ctx.fillStyle = col;
  let cx = x;
  for (const ch of String(str).toUpperCase()) {
    const g = F[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * scale, y + ((i / 3) | 0) * scale, scale, scale);
    cx += 4 * scale;
  }
}
export const text3w = (str, scale = 1) => String(str).length * 4 * scale - scale;

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

// A mug: x,y = top-left, 4 wide, 5 tall
export function drawMug(ctx, x, y, drink, lv) {
  const d = DRINKS[drink]; if (!d) return;
  R(ctx, x, y, 4, 5, 'rgba(220,235,255,.55)');
  const fill = Math.round(4 * Math.max(0, Math.min(1, lv)));
  if (fill > 0) { R(ctx, x, y + 5 - fill, 4, fill, d.beer); R(ctx, x, y + 5 - fill, 4, 1, d.foam); }
  R(ctx, x + 4, y + 1, 1, 3, 'rgba(220,235,255,.8)');
}

// A person, feet at (x, y). o: {col, skin, hair, hat, dir, moving, drink, lv, raise, dance, wave, bz, bartender}
export function drawChar(ctx, x, y, o, t) {
  let cx = Math.round(x), cy = Math.round(y);
  const shirt = o.bartender ? '#efe6d6' : SHIRTS[o.col] || SHIRTS[0];
  const skin = SKINS[o.skin] || SKINS[0];
  const hair = o.bartender ? '#2a1a12' : HAIR[(o.col + o.skin) % HAIR.length];
  let dir = o.dir | 0;
  const step = o.moving ? (Math.floor(t * 8) % 2) : 0;
  if (o.dance) { cy -= Math.floor(t * 6) % 2; dir = Math.floor(t * 3) % 2 ? 2 : 3; }

  R(ctx, cx - 4, cy - 1, 8, 2, 'rgba(0,0,0,.35)');
  // legs + shoes
  const pants = o.bartender ? '#2a2a33' : '#2d2d40';
  R(ctx, cx - 3, cy - 5, 2, 4 - step, pants); R(ctx, cx + 1, cy - 5, 2, 4 - (o.moving ? 1 - step : 0), pants);
  R(ctx, cx - 3, cy - 2 - step, 2, 1, '#1a1010'); R(ctx, cx + 1, cy - 2 - (o.moving ? 1 - step : 0), 2, 1, '#1a1010');
  // body
  R(ctx, cx - 4, cy - 11, 8, 6, shirt); R(ctx, cx - 4, cy - 6, 8, 1, shade(shirt, 0.75));
  if (o.bartender) { R(ctx, cx - 3, cy - 9, 6, 5, '#7a3b2a'); }
  // arms
  const arm = shade(shirt, 0.85);
  R(ctx, cx - 5, cy - 10 - (o.wave ? 4 : 0), 1, 4, o.wave && Math.floor(t * 6) % 2 ? skin : arm);
  if (o.drink) {
    if (o.raise) { R(ctx, cx + 4, cy - 14, 1, 4, arm); drawMug(ctx, cx + 4, cy - 19, o.drink, o.lv); }
    else { R(ctx, cx + 4, cy - 10, 1, 3, arm); drawMug(ctx, cx + 4, cy - 10, o.drink, o.lv); }
  } else R(ctx, cx + 4, cy - 10, 1, 4, arm);
  // head
  R(ctx, cx - 3, cy - 17, 6, 6, skin);
  if (dir !== 1) {
    const ex = dir === 2 ? [-3, -1] : dir === 3 ? [0, 2] : [-2, 1];
    R(ctx, cx + ex[0], cy - 15, 1, 1, '#1d1d1d'); R(ctx, cx + ex[1], cy - 15, 1, 1, '#1d1d1d');
    if (o.bz > 55) { R(ctx, cx + ex[0] - (dir === 0 ? 1 : 0), cy - 13, 1, 1, '#e87a8a'); R(ctx, cx + ex[1] + (dir === 0 ? 1 : 0), cy - 13, 1, 1, '#e87a8a'); }
    if (o.bartender) R(ctx, cx - 2, cy - 13, 4, 1, '#4a2a18');
  }
  R(ctx, cx - 3, cy - 18, 6, 2, hair);
  if (dir === 1) R(ctx, cx - 3, cy - 16, 6, 3, hair);
  else if (dir === 2) R(ctx, cx + 2, cy - 16, 1, 3, hair);
  else if (dir === 3) R(ctx, cx - 3, cy - 16, 1, 3, hair);
  // hats
  const hc = shade(shirt, 0.7);
  switch (o.hat | 0) {
    case 1: R(ctx, cx - 3, cy - 20, 6, 3, hc); R(ctx, cx - 1, cy - 21, 2, 1, '#f2f2f2'); break;
    case 2: R(ctx, cx - 3, cy - 19, 6, 2, hc); if (dir === 2) R(ctx, cx - 5, cy - 18, 2, 1, hc); else if (dir === 3) R(ctx, cx + 3, cy - 18, 2, 1, hc); else if (dir === 0) R(ctx, cx - 3, cy - 17, 6, 1, shade(hc, 0.8)); break;
    case 3: R(ctx, cx - 4, cy - 19, 8, 1, '#1b1b22'); R(ctx, cx - 2, cy - 24, 4, 5, '#1b1b22'); R(ctx, cx - 2, cy - 21, 4, 1, '#a8323c'); break;
    case 4: R(ctx, cx - 3, cy - 20, 6, 3, '#9aa0a8'); R(ctx, cx - 5, cy - 21, 2, 1, '#efe4c8'); R(ctx, cx - 5, cy - 23, 1, 2, '#efe4c8'); R(ctx, cx + 3, cy - 21, 2, 1, '#efe4c8'); R(ctx, cx + 4, cy - 23, 1, 2, '#efe4c8'); break;
    case 5: R(ctx, cx - 2, cy - 20, 4, 2, '#ff5470'); R(ctx, cx - 1, cy - 22, 2, 2, '#f2c230'); R(ctx, cx, cy - 23, 1, 1, '#ffffff'); break;
  }
}

// ---------------------------------------------------------------- the room
export const SPOTS = {
  bar: { x0: 12, x1: 120, y0: 64, y1: 78 },
  jukebox: { x: 304, y: 168 },
};
// rectangles you can't walk into (feet position)
export const BLOCKS = [
  { x0: 0, y0: 0, x1: 320, y1: 62 },     // back wall
  { x0: 0, y0: 0, x1: 154, y1: 67 },     // bar counter
  { x0: 28, y0: 112, x1: 112, y1: 134 }, // chug table
  { x0: 166, y0: 116, x1: 214, y1: 138 },// quiz table
  { x0: 214, y0: 98, x1: 232, y1: 124 }, // quiz chalkboard
  { x0: 12, y0: 102, x1: 28, y1: 122 },  // chug sign
  { x0: 294, y0: 136, x1: 320, y1: 172 },// jukebox
  { x0: 110, y0: 160, x1: 164, y1: 176 },// beer pong table
  { x0: 246, y0: 104, x1: 268, y1: 116 },// karaoke stage
  { x0: 10, y0: 144, x1: 30, y1: 158 },  // orders chalkboard
  { x0: 0, y0: 0, x1: 4, y1: 180 }, { x0: 316, y0: 0, x1: 320, y1: 180 }, { x0: 0, y0: 176, x1: 320, y1: 180 },
];
export const LIGHTS = [
  { x: 40, y: 54, r: 46 }, { x: 110, y: 54, r: 46 }, { x: 70, y: 118, r: 58 }, { x: 190, y: 122, r: 52 }, { x: 290, y: 60, r: 44 },
  { x: 137, y: 160, r: 40 }, { x: 257, y: 108, r: 34 }, { x: 24, y: 150, r: 30 },
];
export const FIRE = { x: 218, y: 50 };

export function makeBackground() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const rnd = mulberry(1993);
  // floor planks
  for (let y = 60; y < H; y += 6) {
    R(g, 0, y, W, 6, (y / 6) % 2 ? '#6b4226' : '#623c22');
    R(g, 0, y + 5, W, 1, '#3e2614');
    let x = ((y * 37) % 50) - 50;
    while (x < W) { x += 34 + ((rnd() * 30) | 0); R(g, x, y, 1, 5, '#4a2d18'); }
  }
  for (let i = 0; i < 260; i++) R(g, (rnd() * W) | 0, 60 + ((rnd() * 120) | 0), 1, 1, rnd() < .5 ? '#77492a' : '#563420');
  // rug by the fire
  R(g, 182, 66, 72, 22, '#7a2b2f'); R(g, 184, 68, 68, 18, '#933a36');
  for (let x = 186; x < 250; x += 6) { R(g, x, 70, 3, 3, '#c9a24a'); R(g, x + 3, 80, 3, 3, '#c9a24a'); }
  // back wall
  R(g, 0, 0, W, 38, '#3a2418');
  for (let x = 0; x < W; x += 8) R(g, x, 0, 4, 38, '#3f281b');
  R(g, 0, 36, W, 26, '#4a2c1a');
  for (let x = 0; x < W; x += 10) R(g, x, 36, 1, 26, '#3b2214');
  R(g, 0, 36, W, 2, '#5d3a23'); R(g, 0, 60, W, 2, '#2a190f');
  // shelves of bottles behind the bar
  for (const sy of [20, 33]) {
    R(g, 8, sy, 144, 2, '#6d4528'); R(g, 8, sy + 2, 144, 1, '#2a190f');
    for (let x = 11; x < 148; x += 5 + ((rnd() * 3) | 0)) {
      const h = 5 + ((rnd() * 4) | 0), col = ['#3c7a3a', '#8a2c2c', '#d8a84a', '#2c4f8a', '#e8e0c8', '#5a2c6a'][(rnd() * 6) | 0];
      R(g, x, sy - h, 3, h, col); R(g, x + 1, sy - h - 2, 1, 2, col); R(g, x, sy - h + 1, 1, h - 2, 'rgba(255,255,255,.25)');
    }
  }
  // neon sign
  const sign = 'PIXEL PUB', sw = text3w(sign, 1);
  R(g, 80 - sw / 2 - 4, 2, sw + 8, 9, '#1c0f0c');
  text3(g, sign, Math.round(80 - sw / 2), 4, '#ff5470');
  // bar counter
  R(g, 6, 44, 150, 4, '#a06a3c'); R(g, 6, 48, 150, 3, '#8a5a33'); R(g, 6, 51, 150, 1, '#5a3720');
  R(g, 6, 52, 150, 14, '#4e2f1b');
  for (let x = 10; x < 154; x += 16) { R(g, x, 54, 12, 10, '#583520'); R(g, x, 54, 12, 1, '#6a4028'); }
  R(g, 6, 65, 150, 2, '#2a190f');
  for (const tx of [34, 56, 78, 100]) { R(g, tx, 38, 3, 7, '#d9b25a'); R(g, tx - 1, 36, 5, 2, '#f0d48a'); R(g, tx + 1, 45, 1, 2, '#b08a3a'); }
  // pour station sign on the counter front
  R(g, 118, 55, 26, 9, '#1c0f0c'); text3(g, 'POUR', 123, 57, '#f2a33a');
  // windows
  for (const wx of [164, 254]) {
    R(g, wx - 2, 6, 32, 30, '#2a1a10'); R(g, wx, 8, 28, 26, '#1b2440');
    R(g, wx, 26, 28, 8, '#d8e0f0'); R(g, wx + 4, 22, 10, 4, '#2a3046'); R(g, wx + 14, 20, 8, 6, '#232a40');
    R(g, wx + 13, 8, 2, 26, '#2a1a10'); R(g, wx, 20, 28, 1, '#2a1a10');
  }
  R(g, 258, 11, 5, 5, '#f4efd2'); R(g, 260, 11, 3, 3, '#1b2440');
  // fireplace
  R(g, 200, 12, 38, 50, '#6e6a66');
  for (let y = 12; y < 62; y += 5) for (let x = 200 + (((y / 5) | 0) % 2) * 4; x < 236; x += 8) R(g, x, y, 7, 4, '#7d7872');
  R(g, 196, 30, 46, 3, '#4a3a30');
  R(g, 208, 38, 22, 24, '#140a06');
  R(g, 210, 58, 18, 3, '#3a2214');
  // dartboard + throw line
  const bx = 290, by = 22;
  for (const [r, col] of [[11, '#2a190f'], [10, '#1a1a1a'], [8, '#e9dcb8'], [6, '#c0392b'], [4, '#e9dcb8'], [2, '#2e8b57'], [1, '#c0392b']]) {
    g.fillStyle = col; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
  }
  R(g, 278, 86, 2, 1, '#d8d0c0');
  for (let x = 274; x < 308; x += 4) R(g, x, 88, 2, 1, '#d8d0c0');
  R(g, 278, 40, 24, 9, '#1c0f0c'); text3(g, 'DARTS', 280, 42, '#e9dcb8');
  // chug table
  R(g, 30, 112, 80, 10, '#8a5a33'); R(g, 30, 112, 80, 1, '#a06a3c'); R(g, 30, 122, 80, 3, '#5a3720');
  for (const lx of [33, 105]) R(g, lx, 125, 3, 8, '#4a2d18');
  for (const mx of [40, 60, 80, 96]) drawMug(g, mx, 108, 'lager', mx % 3 ? 1 : 0.3);
  R(g, 14, 102, 14, 18, '#2a2a2a'); R(g, 15, 103, 12, 14, '#1d2b22'); text3(g, 'CHUG', 15, 106, '#e8e0c8'); R(g, 15, 117, 2, 5, '#4a2d18'); R(g, 25, 117, 2, 5, '#4a2d18');
  // quiz table + chalkboard
  g.fillStyle = '#8a5a33'; g.beginPath(); g.ellipse(190, 124, 24, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#a06a3c'; g.beginPath(); g.ellipse(190, 123, 23, 7, 0, 0, Math.PI * 2); g.fill();
  R(g, 188, 131, 4, 8, '#4a2d18');
  R(g, 182, 118, 10, 6, '#efe7d2'); R(g, 183, 119, 6, 1, '#8a8a8a'); R(g, 183, 121, 7, 1, '#8a8a8a');
  R(g, 214, 96, 18, 22, '#5a3720'); R(g, 216, 98, 14, 15, '#1d2b22'); text3(g, 'QUIZ', 216, 101, '#e8e0c8'); R(g, 216, 118, 2, 6, '#4a2d18'); R(g, 228, 118, 2, 6, '#4a2d18');
  // jukebox
  R(g, 296, 136, 20, 34, '#7a2b2f'); R(g, 298, 138, 16, 10, '#f2c230'); R(g, 296, 136, 20, 3, '#a8424a');
  R(g, 299, 150, 14, 10, '#1a100b'); for (let x = 300; x < 312; x += 3) R(g, x, 151, 2, 8, '#3a2a20');
  R(g, 296, 168, 20, 2, '#2a190f');
  // beer pong table with two triangles of cups
  R(g, 112, 162, 50, 8, '#2f6b3a'); R(g, 112, 162, 50, 1, '#3f8a4c'); R(g, 136, 162, 1, 8, '#e9dcb8'); R(g, 112, 170, 50, 2, '#1f4527');
  for (const lx of [114, 158]) R(g, lx, 172, 2, 4, '#4a2d18');
  for (const [cx, cy] of [[115, 164], [118, 163], [118, 166], [157, 164], [154, 163], [154, 166]]) { R(g, cx, cy, 2, 2, '#d23a3a'); R(g, cx, cy, 2, 1, '#f08080'); }
  R(g, 128, 153, 18, 7, '#1c0f0c'); text3(g, 'PONG', 129, 154, '#7fd36b');
  // karaoke stage and mic stand
  R(g, 244, 108, 26, 6, '#5a2c6a'); R(g, 244, 108, 26, 1, '#7a4a8a'); R(g, 244, 114, 26, 2, '#2a1530');
  R(g, 256, 96, 1, 12, '#9aa0a8'); R(g, 254, 107, 5, 1, '#9aa0a8'); R(g, 255, 94, 3, 3, '#3a3a40');
  R(g, 240, 90, 34, 7, '#1c0f0c'); text3(g, 'KARAOKE', 242, 91, '#ff7ab0');
  // orders chalkboard
  R(g, 10, 140, 20, 18, '#5a3720'); R(g, 12, 142, 16, 12, '#1d2b22'); text3(g, 'ORDR', 12, 143, '#e8e0c8');
  for (let i = 0; i < 3; i++) R(g, 14, 149 + i * 2, 4 + i * 3, 1, '#8aa090');
  R(g, 12, 158, 2, 4, '#4a2d18'); R(g, 26, 158, 2, 4, '#4a2d18');
  // hanging lamps
  for (const l of [40, 110, 290]) R(g, l, 0, 1, 4, '#1a100b');
  return c;
}

// animated bits drawn over the background each frame
export function drawAmbient(ctx, t, rnd) {
  // snow in the windows
  for (const wx of [164, 254]) {
    for (let i = 0; i < 10; i++) {
      const sx = wx + ((i * 7 + Math.floor(t * 3 + i) * 3) % 28);
      const sy = 8 + ((i * 11 + t * 9 * (1 + (i % 3) * .3)) % 18);
      if (sx < wx + 28) R(ctx, sx, sy, 1, 1, '#ffffff');
    }
  }
  // fire
  for (let i = 0; i < 9; i++) {
    const fx = 210 + i * 2, h = 6 + Math.abs(Math.sin(t * 7 + i * 1.7)) * 10 + (rnd() * 3);
    R(ctx, fx, 58 - h, 2, h, i % 3 ? '#f2a33a' : '#e8543e');
    R(ctx, fx, 58 - h * .5, 2, h * .5, '#ffd36b');
  }
  // jukebox lights
  const k = Math.floor(t * 4) % 4;
  for (let i = 0; i < 4; i++) R(ctx, 298 + i * 4, 162, 3, 2, i === k ? '#40c9c0' : '#3a2a20');
}

// lamps: drawn at low resolution with 'lighter' blending
export function drawLights(ctx, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,8,22,.30)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, a) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,170,80,${a})`); gr.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (const l of LIGHTS) glow(l.x, l.y, l.r, 0.13);
  glow(FIRE.x, FIRE.y, 56 + Math.sin(t * 9) * 3, 0.22 + Math.sin(t * 13) * 0.03);
  ctx.restore();
  for (const l of [40, 110, 290]) { R(ctx, l - 2, 4, 5, 2, '#2a190f'); R(ctx, l - 1, 6, 3, 1, '#ffd36b'); }
  // the neon sign glows above the lighting
  if (Math.sin(t * 13) < 0.97) {
    ctx.save(); ctx.globalAlpha = 0.35; text3(ctx, 'PIXEL PUB', 63, 5, '#ff5470'); text3(ctx, 'PIXEL PUB', 63, 3, '#ff5470'); ctx.globalAlpha = 1;
    text3(ctx, 'PIXEL PUB', 63, 4, '#ff7a90'); ctx.restore();
  }
}
