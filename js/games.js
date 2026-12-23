// The four minigames. Each runs locally from a shared seed, so everyone at a table plays the
// same round; players publish only their result. Canvas games draw on a 200x120 canvas.
import { mulberry, text3, text3w, DRINKS, drawMug } from './art.js';
import { sfx } from './sfx.js';

export const STATIONS = [
  { id: 'darts', name: 'Darts', mode: 'vs', x: 290, y: 96, desc: 'Three darts each, highest total wins. The board is steady; your hand gets less so with every pint.' },
  { id: 'chug', name: 'Chug race', mode: 'vs', x: 70, y: 142, desc: 'Mash Space or tap as fast as you can to empty your mug first.' },
  { id: 'pour', name: 'Perfect pour', mode: 'coop', x: 136, y: 74, desc: 'Pour five pints to the line, foam included. The team wins with an average of 70 points a pint.' },
  { id: 'quiz', name: 'Pub quiz', mode: 'coop', x: 190, y: 148, desc: 'Six questions, twelve seconds each. The team wins with 60% right answers between you.' },
];

// first option is the right one; options are shuffled per round
const QUIZ = [
  ['What gives beer most of its bitterness?', 'Hops', 'Barley', 'Yeast', 'Salt'],
  ['Oktoberfest takes place in which city?', 'Munich', 'Berlin', 'Vienna', 'Prague'],
  ['Which grain is malted for most beers?', 'Barley', 'Rice', 'Oats', 'Corn'],
  ['Which gas makes beer fizzy?', 'Carbon dioxide', 'Oxygen', 'Nitrogen only', 'Helium'],
  ['What does IPA stand for?', 'India Pale Ale', 'Imperial Porter Ale', 'Irish Pub Ale', 'Italian Pale Amber'],
  ['Pilsner beer is named after a city in which country?', 'Czech Republic', 'Germany', 'Poland', 'Austria'],
  ['Guinness was first brewed in which city?', 'Dublin', 'London', 'Belfast', 'Cork'],
  ['Lambic beers come from which country?', 'Belgium', 'Netherlands', 'France', 'Denmark'],
  ['The 1516 beer purity law (Reinheitsgebot) comes from where?', 'Bavaria', 'Bohemia', 'Flanders', 'Scotland'],
  ['Kvass is traditionally made from what?', 'Rye bread', 'Potatoes', 'Apples', 'Honey'],
  ['Yeast turns sugar into alcohol by...', 'Fermentation', 'Distillation', 'Filtration', 'Oxidation'],
  ['How many numbered sections does a dartboard have?', '20', '12', '16', '24'],
  ['The best possible score with three darts is...', '180', '150', '160', '200'],
  ['What is the inner bullseye worth in darts?', '50', '25', '100', '60'],
  ['What is the capital of Estonia?', 'Tallinn', 'Tartu', 'Riga', 'Helsinki'],
  ['Which sea lies along the coast of Estonia?', 'Baltic Sea', 'North Sea', 'Black Sea', 'White Sea'],
  ['Which planet is known as the Red Planet?', 'Mars', 'Venus', 'Jupiter', 'Mercury'],
  ['What is the largest planet in our Solar System?', 'Jupiter', 'Saturn', 'Neptune', 'Earth'],
  ['What is the largest ocean on Earth?', 'Pacific', 'Atlantic', 'Indian', 'Arctic'],
  ['What is the chemical symbol for gold?', 'Au', 'Ag', 'Gd', 'Go'],
  ['Which metal is liquid at room temperature?', 'Mercury', 'Tin', 'Lead', 'Zinc'],
  ['Water boils at what temperature at sea level?', '100 °C', '90 °C', '110 °C', '120 °C'],
  ['How many sides does a hexagon have?', '6', '5', '7', '8'],
  ['What is the smallest prime number?', '2', '1', '3', '0'],
  ['How many bits are in a byte?', '8', '4', '10', '16'],
  ['In which year did people first walk on the Moon?', '1969', '1959', '1972', '1965'],
  ['Who painted the Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Rembrandt'],
  ['How many continents are there?', '7', '5', '6', '8'],
  ['What is the fastest land animal?', 'Cheetah', 'Lion', 'Pronghorn', 'Greyhound'],
  ['How many keys does a standard piano have?', '88', '76', '64', '92'],
  ['How many strings does a standard guitar have?', '6', '4', '5', '7'],
  ['How many players does a football team have on the pitch?', '11', '10', '9', '12'],
  ['A regular football match lasts how many minutes?', '90', '80', '100', '60'],
  ['Which language has the most native speakers?', 'Mandarin Chinese', 'English', 'Spanish', 'Hindi'],
  ['Which of these is NOT a primary colour of light?', 'Yellow', 'Red', 'Green', 'Blue'],
  ['What do bees make?', 'Honey', 'Wax only', 'Nectar', 'Pollen'],
  ['How many hours are in a week?', '168', '144', '172', '120'],
  ['Which country has the most people?', 'India', 'China', 'USA', 'Indonesia'],
];

const fmt = (ms) => (ms / 1000).toFixed(2) + ' s';

// ---------------------------------------------------------------- darts
function darts(seed, bz) {
  const r = mulberry(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const amp = 16 + Math.min(100, bz) * 0.22;
  const RINGS = [[3, 50, '#2e8b57'], [7, 25, '#c0392b'], [15, 20, '#e9dcb8'], [24, 15, '#1d1d1d'], [33, 10, '#e9dcb8'], [42, 5, '#1d1d1d']];
  const g = { t: 0, thrown: [], score: 0, done: false, wait: 0, flash: '' };
  const aim = () => ({ x: 100 + Math.sin(g.t * 1.1 + ph[0]) * amp + Math.sin(g.t * 2.7 + ph[1]) * amp * 0.45,
                       y: 62 + Math.sin(g.t * 1.4 + ph[2]) * amp * 0.8 + Math.sin(g.t * 3.1 + ph[3]) * amp * 0.35 });
  return {
    get done() { return g.done; },
    result: () => ({ s: g.score }),
    label: (res) => `${res.s} pts`,
    status: () => (g.done ? `Total: ${g.score}` : `Dart ${Math.min(3, g.thrown.length + 1)} of 3. Click or press Space to throw.`),
    update(dt) {
      g.t += dt;
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && g.thrown.length >= 3) g.done = true; }
      if (g.t > 25 && g.thrown.length < 3) { g.thrown.push({ x: -99, y: -99, p: 0 }); g.wait = 0.8; }
    },
    press() {
      if (g.thrown.length >= 3 || g.wait > 0) return;
      const a = aim(), d = Math.hypot(a.x - 100, a.y - 62);
      const ring = RINGS.find((x) => d <= x[0]);
      const p = ring ? ring[1] : 0;
      g.thrown.push({ x: a.x, y: a.y, p }); g.score += p; g.flash = p ? `+${p}` : 'MISS';
      g.wait = 0.7; sfx.thunk();
    },
    draw(c) {
      c.fillStyle = '#2a190f'; c.fillRect(0, 0, 200, 120);
      c.fillStyle = '#3a2418'; for (let x = 0; x < 200; x += 8) c.fillRect(x, 0, 4, 120);
      c.fillStyle = '#4a2d18'; c.beginPath(); c.arc(100, 62, 50, 0, 7); c.fill();
      for (const [rad, , col] of [...RINGS].reverse()) { c.fillStyle = col; c.beginPath(); c.arc(100, 62, rad, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(192,57,43,.9)'; for (let i = 0; i < 20; i += 2) { c.beginPath(); c.moveTo(100, 62); c.arc(100, 62, 42, i * Math.PI / 10, (i + 1) * Math.PI / 10); c.closePath(); c.globalAlpha = .35; c.fill(); c.globalAlpha = 1; }
      for (const d of g.thrown) if (d.x > -50) { c.fillStyle = '#f2c230'; c.fillRect(d.x - 1, d.y - 1, 2, 2); c.fillStyle = '#e8543e'; c.fillRect(d.x + 1, d.y - 4, 1, 3); }
      if (g.thrown.length < 3 && !g.done) {
        const a = aim(), x = Math.round(a.x), y = Math.round(a.y);
        c.fillStyle = '#1a100b'; c.fillRect(x - 8, y - 1, 17, 3); c.fillRect(x - 1, y - 8, 3, 17);
        c.fillStyle = '#ffffff'; c.fillRect(x - 7, y, 5, 1); c.fillRect(x + 3, y, 5, 1); c.fillRect(x, y - 7, 1, 5); c.fillRect(x, y + 3, 1, 5);
        c.fillStyle = '#ff5470'; c.fillRect(x, y, 1, 1);
      }
      text3(c, `SCORE ${g.score}`, 6, 6, '#f2a33a', 2);
      if (g.wait > 0 && g.flash) text3(c, g.flash, 194 - text3w(g.flash, 2), 6, g.flash === 'MISS' ? '#ff5470' : '#7fd36b', 2);
      for (let i = 0; i < 3; i++) { c.fillStyle = i < g.thrown.length ? '#5a3720' : '#f2c230'; c.fillRect(6 + i * 6, 110, 3, 6); }
    },
  };
}

// ---------------------------------------------------------------- chug race
function chug(seed, bz, drink) {
  const LIMIT = 12, TAPS = 34;
  const g = { t: 0, lv: 1, done: false, ms: 0, bubbles: [] };
  const d = DRINKS[drink] ? drink : 'lager';
  return {
    get done() { return g.done; },
    result: () => ({ s: g.lv <= 0 ? Math.round(1000 + Math.max(0, LIMIT * 1000 - g.ms) / 12) : Math.round((1 - g.lv) * 1000), ms: g.lv <= 0 ? Math.round(g.ms) : 0 }),
    label: (res) => (res.ms ? fmt(res.ms) : `${Math.round(res.s / 10)}% drunk`),
    status: () => (g.done ? (g.lv <= 0 ? `Empty in ${fmt(g.ms)}!` : 'Time! Not quite empty.') : 'Mash Space or tap the glass!'),
    update(dt) {
      if (g.done) return;
      g.t += dt;
      if (g.t >= LIMIT) { g.done = true; g.ms = LIMIT * 1000; }
      for (const b of g.bubbles) b.y -= dt * 30;
      g.bubbles = g.bubbles.filter((b) => b.y > 20);
    },
    press() {
      if (g.done) return;
      g.lv -= 1 / TAPS; sfx.tap();
      g.bubbles.push({ x: 84 + Math.random() * 30, y: 100 });
      if (g.lv <= 0) { g.lv = 0; g.done = true; g.ms = g.t * 1000; sfx.good(); }
    },
    draw(c) {
      c.fillStyle = '#2a190f'; c.fillRect(0, 0, 200, 120);
      c.fillStyle = '#5a3720'; c.fillRect(0, 104, 200, 16);
      // big mug
      c.fillStyle = 'rgba(220,235,255,.25)'; c.fillRect(76, 16, 48, 88);
      const h = Math.round(84 * g.lv);
      c.fillStyle = DRINKS[d].beer; c.fillRect(78, 102 - h, 44, h);
      if (h > 0) { c.fillStyle = DRINKS[d].foam; c.fillRect(78, 102 - h, 44, Math.min(h, 6)); }
      c.fillStyle = 'rgba(255,255,255,.6)'; for (const b of g.bubbles) if (b.y > 102 - h) c.fillRect(b.x, b.y, 2, 2);
      c.fillStyle = 'rgba(220,235,255,.6)'; c.fillRect(124, 34, 10, 4); c.fillRect(130, 34, 4, 44); c.fillRect(124, 74, 10, 4);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(80, 18, 3, 82);
      const left = Math.max(0, LIMIT - g.t);
      text3(c, g.done && g.lv <= 0 ? fmt(g.ms) : left.toFixed(1), 6, 6, '#f2a33a', 2);
      c.fillStyle = '#1a100b'; c.fillRect(150, 20, 10, 84); c.fillStyle = '#7fd36b'; c.fillRect(150, 20 + 84 * g.lv, 10, 84 * (1 - g.lv));
    },
  };
}

// ---------------------------------------------------------------- perfect pour (coop)
function pour(seed) {
  const r = mulberry(seed), targets = Array.from({ length: 5 }, () => 0.55 + r() * 0.33);
  const g = { i: 0, lv: 0, holding: false, pts: [], wait: 0, done: false, flash: '' };
  const top = () => g.lv * 1.14;     // liquid + foam head
  function finish() {
    const tg = targets[g.i], tp = top();
    const p = tp > 1 ? 0 : Math.max(0, Math.round(100 - Math.abs(tp - tg) * 420));
    g.pts.push(p); g.flash = tp > 1 ? 'SPILL' : `+${p}`; g.wait = 0.9; g.holding = false;
    p >= 80 ? sfx.good() : p === 0 ? sfx.bad() : sfx.beep();
  }
  const sum = () => g.pts.reduce((a, b) => a + b, 0);
  return {
    get done() { return g.done; },
    result: () => ({ s: sum() }),
    label: (res) => `${res.s} / 500`,
    status: () => (g.done ? `Your pours: ${g.pts.join(', ')}` : `Pint ${g.i + 1} of 5. Hold Space or press and hold the glass; let go at the line.`),
    update(dt) {
      if (g.done) return;
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0) { g.i++; g.lv = 0; if (g.i >= 5) g.done = true; } return; }
      if (g.holding) { g.lv += dt * (0.28 + g.lv * 0.12); if (top() > 1.04) finish(); }
    },
    press() { if (!g.done && g.wait <= 0 && !g.holding) { g.holding = true; sfx.pour(); } },
    release() { if (g.holding && g.wait <= 0) finish(); },
    draw(c) {
      c.fillStyle = '#2a190f'; c.fillRect(0, 0, 200, 120);
      c.fillStyle = '#5a3720'; c.fillRect(0, 104, 200, 16);
      // tap
      c.fillStyle = '#d9b25a'; c.fillRect(94, 0, 12, 10); c.fillRect(98, 10, 4, 8);
      if (g.holding) { c.fillStyle = '#f2b632'; c.fillRect(99, 18, 2, 104 - 18 - Math.round(84 * g.lv)); }
      // glass 84 tall
      c.fillStyle = 'rgba(220,235,255,.22)'; c.fillRect(80, 20, 40, 84);
      const h = Math.round(84 * Math.min(1, g.lv)), fh = Math.round(84 * Math.min(1, top())) - h;
      c.fillStyle = '#f2b632'; c.fillRect(82, 104 - h, 36, h);
      c.fillStyle = '#fff6dc'; c.fillRect(82, 104 - h - fh, 36, fh);
      if (g.i < 5) { const ty = 104 - Math.round(84 * targets[g.i]); c.fillStyle = '#7fd36b'; c.fillRect(74, ty, 52, 1); c.fillRect(70, ty - 1, 4, 3); c.fillRect(126, ty - 1, 4, 3); }
      c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(84, 22, 3, 80);
      text3(c, `PINT ${Math.min(5, g.i + 1)}/5`, 6, 6, '#f2a33a', 2);
      text3(c, `${sum()}`, 194 - text3w(`${sum()}`, 2), 6, '#f2a33a', 2);
      if (g.wait > 0) text3(c, g.flash, 150, 54, g.flash === 'SPILL' ? '#ff5470' : '#7fd36b', 2);
      for (let k = 0; k < g.pts.length; k++) drawMug(c, 8 + k * 8, 96, 'lager', g.pts[k] / 100);
    },
  };
}

// ---------------------------------------------------------------- pub quiz (coop, DOM)
function quiz(seed) {
  const r = mulberry(seed), pool = QUIZ.map((q, i) => i);
  for (let i = pool.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const qs = pool.slice(0, 6).map((i) => {
    const [text, ...opts] = QUIZ[i], order = [0, 1, 2, 3];
    for (let k = 3; k > 0; k--) { const j = (r() * (k + 1)) | 0; [order[k], order[j]] = [order[j], order[k]]; }
    return { text, opts: order.map((o) => opts[o]), right: order.indexOf(0) };
  });
  const TIME = 12;
  const g = { i: 0, t: TIME, picked: -1, wait: 0, right: 0, score: 0, done: false, drawn: -1 };
  const el = (id) => document.getElementById(id);
  function render() {
    const q = qs[g.i]; if (!q) return;
    el('qNum').textContent = `Question ${g.i + 1} of 6 · ${g.right} right`;
    el('qText').textContent = q.text;
    el('qOpts').innerHTML = '';
    q.opts.forEach((o, k) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = `${'ABCD'[k]}  ${o}`;
      b.addEventListener('click', () => pick(k)); el('qOpts').appendChild(b);
    });
    g.drawn = g.i;
  }
  function pick(k) {
    if (g.picked >= 0 || g.done || g.wait > 0) return;
    const q = qs[g.i]; g.picked = k;
    const ok = k === q.right;
    if (ok) { g.right++; g.score += 100 + Math.round(g.t * 5); sfx.good(); } else sfx.bad();
    [...el('qOpts').children].forEach((b, j) => { b.disabled = true; if (j === q.right) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
    g.wait = 1.4;
  }
  return {
    dom: true,
    get done() { return g.done; },
    result: () => ({ s: g.score, c: g.right }),
    label: (res) => `${res.c ?? 0}/6 right`,
    status: () => (g.done ? `You got ${g.right} of 6.` : 'Click an answer, or press 1 to 4.'),
    update(dt) {
      if (g.done) return;
      if (g.drawn !== g.i) render();
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0) { g.i++; g.t = TIME; g.picked = -1; if (g.i >= 6) g.done = true; } }
      else { g.t -= dt; if (g.t <= 0) { g.t = 0; pick(-1); } }
      el('qTime').textContent = g.done ? '' : `${Math.ceil(g.t)} s`;
    },
    key(n) { pick(n); },
    press() {},
    draw() {},
  };
}

export function makeGame(kind, seed, me) {
  if (kind === 'darts') return darts(seed, me.bz);
  if (kind === 'chug') return chug(seed, me.bz, me.drink);
  if (kind === 'pour') return pour(seed);
  return quiz(seed);
}

// What a finished round means for the table. results: [{name, res, me}]
export function standings(st, results, playing) {
  if (st.mode === 'vs') {
    const sorted = [...results].sort((a, b) => b.res.s - a.res.s);
    return { sorted, winner: sorted[0] };
  }
  const n = Math.max(1, playing);
  if (st.id === 'pour') {
    const total = results.reduce((a, r) => a + r.res.s, 0), goal = 350 * n;
    return { sorted: [...results].sort((a, b) => b.res.s - a.res.s), team: { total, goal, max: 500 * n, label: `${total} of ${goal} points needed`, win: total >= goal } };
  }
  const right = results.reduce((a, r) => a + (r.res.c || 0), 0), goal = Math.ceil(6 * n * 0.6);
  return { sorted: [...results].sort((a, b) => b.res.s - a.res.s), team: { total: right, goal, max: 6 * n, label: `${right} right, ${goal} needed`, win: right >= goal } };
}
