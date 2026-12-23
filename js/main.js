import { W, H, SHIRTS, SKINS, HATS, DRINKS, SPOTS, BLOCKS, makeBackground, drawAmbient, drawLights, drawChar, drawMug, text3, text3w, mulberry } from './art.js?v=202612231523';
import { STATIONS, makeGame, standings } from './games.js?v=202612231523';
import { createNet, clampN, str, roomName } from './net.js?v=202612231523';

// where anyone can play without a claude.ai account
const PUBLIC_URL = 'https://valerykurchev-bit.github.io/pixel-pub/';
import { sfx, unlock, setSong, setListening, SONGS } from './sfx.js?v=202612231523';
import { createNpcs, drawDog } from './npcs.js?v=202612231523';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), view = $('view'), ctx = cv.getContext('2d');
const lo = document.createElement('canvas'); lo.width = W; lo.height = H;
const lc = lo.getContext('2d');
const bg = makeBackground();
const rnd = mulberry(7);
const net = createNet();

// ---------------------------------------------------------------- me
let profile = null;
try { profile = JSON.parse(localStorage.getItem('pixelpub.profile') || 'null'); } catch (e) {}
const me = {
  nm: str(profile?.nm, 16) || '',
  col: clampN(profile?.col, 0, SHIRTS.length - 1, (Math.random() * SHIRTS.length) | 0),
  skin: clampN(profile?.skin, 0, SKINS.length - 1, 0),
  hat: clampN(profile?.hat, 0, HATS.length - 1, 0),
  x: 160, y: 108, dir: 0, moving: false,
  drink: null, lv: 0, bz: 0, sipping: false,
  say: { n: 0, txt: '' }, emo: { n: 0, k: '' }, ch: 0, cc: 0, w: 0,
  st: null, g: null, r: null,
  jb: { s: -1, at: 0, by: '' },   // what the pub's jukebox plays: the newest pick anyone in the pub knows of
};
const local = { chT: -1e9, waveUntil: 0, sipSound: 0, target: null, sent: {}, entered: !!(profile && me.nm) };

function publishAll() {
  // a newcomer stays invisible to others (no name) until they walk in
  net.set({ nm: local.entered ? me.nm : null, col: me.col, skin: me.skin, hat: me.hat, x: Math.round(me.x), y: Math.round(me.y), dir: me.dir, mv: me.moving,
    dr: me.drink, lv: Math.round(me.lv * 20) / 20, bz: Math.round(me.bz), sp: me.sipping, say: me.say, emo: me.emo, ch: me.ch, cc: me.cc, w: me.w,
    st: me.st, g: me.g, r: me.r, jb: me.jb });
}
// send only what changed since last time
function publish(fields) {
  const patch = {};
  for (const k in fields) { const v = fields[k], s = JSON.stringify(v); if (local.sent[k] !== s) { local.sent[k] = s; patch[k] = v; } }
  if (Object.keys(patch).length) net.set(patch);
}

// ---------------------------------------------------------------- other players
const rem = new Map();   // peer -> { x, y, sayN, sayAt, sayTxt, chN, chAt, nm }
const logEl = $('log');
function logLine(name, col, text, sys) {
  const d = document.createElement('div');
  if (sys) { d.className = 'sys'; d.textContent = text; }
  else { const b = document.createElement('b'); b.style.color = SHIRTS[col] || '#fff'; b.textContent = name + ': '; d.append(b, document.createTextNode(text)); }
  logEl.append(d); while (logEl.children.length > 80) logEl.firstChild.remove();
  logEl.scrollTop = logEl.scrollHeight;
}
function readPeer(o) {
  const p = o.presence;
  return {
    peer: o.peer, nm: str(p.nm, 16) || 'Someone', col: clampN(p.col, 0, SHIRTS.length - 1, 0) | 0, skin: clampN(p.skin, 0, SKINS.length - 1, 0) | 0,
    hat: clampN(p.hat, 0, HATS.length - 1, 0) | 0, x: clampN(p.x, 0, W, 160), y: clampN(p.y, 0, H, 110), dir: clampN(p.dir, 0, 3, 0) | 0, mv: !!p.mv,
    dr: DRINKS[p.dr] ? p.dr : null, lv: clampN(p.lv, 0, 1, 0), bz: clampN(p.bz, 0, 100, 0), sp: !!p.sp,
    sayN: clampN(p.say?.n, 0, 1e9, 0), sayTxt: str(p.say?.txt, 120), emoK: str(p.emo?.k, 8), emoN: clampN(p.emo?.n, 0, 1e9, 0),
    ch: clampN(p.ch, 0, 1e9, 0), cc: clampN(p.cc, 0, 1e6, 0) | 0, w: clampN(p.w, 0, 1e6, 0) | 0, st: typeof p.st === 'string' ? p.st : null,
    g: p.g, r: p.r,
    jb: p.jb && Number.isInteger(p.jb.s) && p.jb.s >= -1 && p.jb.s < SONGS.length && Number.isFinite(p.jb.at) ? { s: p.jb.s, at: Math.min(p.jb.at, Date.now() + 5000), by: str(p.jb.by, 16) } : null,
  };
}
function syncPeers(now) {
  const seen = new Set();
  for (const o of net.others()) {
    const p = readPeer(o); seen.add(p.peer);
    let r = rem.get(p.peer);
    if (!r) {
      r = { x: p.x, y: p.y, sayN: p.sayN, sayAt: -1e9, sayTxt: '', chN: p.ch, chAt: -1e9, emoN: p.emoN, emoAt: -1e9, nm: p.nm, matched: -1 };
      rem.set(p.peer, r); logLine('', 0, `${p.nm} walked in.`, true);
    }
    if (p.sayN !== r.sayN) { r.sayN = p.sayN; if (p.sayTxt) { r.sayAt = now; r.sayTxt = p.sayTxt; logLine(p.nm, p.col, p.sayTxt); sfx.chat(); } }
    if (p.ch !== r.chN) { r.chN = p.ch; r.chAt = now; }
    if (p.emoN !== r.emoN) { r.emoN = p.emoN; r.emoAt = now; }
    if (r.nm !== p.nm) logLine('', 0, `${r.nm} is now called ${p.nm}.`, true);
    r.p = p; r.nm = p.nm;
  }
  for (const [peer, r] of rem) if (!seen.has(peer)) { logLine('', 0, `${r.nm} left.`, true); rem.delete(peer); }
  // follow the newest jukebox pick, and pass it on so it keeps playing after the picker leaves
  let newest = null;
  for (const [, r] of rem) if (r.p?.jb && r.p.jb.at > me.jb.at && (!newest || r.p.jb.at > newest.at)) newest = r.p.jb;
  if (newest) {
    me.jb = newest; publish({ jb: me.jb }); setSong(me.jb.s, me.jb.at); jukeboxUi();
    const song = SONGS[me.jb.s];
    logLine('', 0, song ? `${me.jb.by || 'Someone'} put on "${song.name}" at the jukebox.` : `${me.jb.by || 'Someone'} stopped the jukebox.`, true);
    if (song && !musicOn) toast(`"${song.name}" is playing. Press Music to hear it.`, 3);
  }
}

// ---------------------------------------------------------------- input
const keys = new Set();
const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
addEventListener('keydown', (e) => {
  unlock();
  if (typing(e)) { if (e.key === 'Escape') e.target.blur(); return; }
  if (!$('intro').hidden) { if (e.key === 'Escape') closeIntro(); return; }
  const k = e.key.toLowerCase();
  if (!$('panel').hidden) { panelKey(e, true); return; }
  if (!$('drinks').hidden) { if (k === 'escape') closeModal('drinks'); return; }
  if (!$('jukebox').hidden) { if (k === 'escape') closeModal('jukebox'); return; }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'e') use();
  else if (k === 'c') cheers();
  else if (k === '1') wave();
  else if (k === '2') dance();
  else if (k === 'enter') { e.preventDefault(); $('chatIn').focus(); }
  else if (k === ' ') setSip(true);
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase(); keys.delete(k);
  if (!$('panel').hidden) { panelKey(e, false); return; }
  if (k === ' ') setSip(false);
});
addEventListener('blur', () => { keys.clear(); setSip(false); });

let geo = { s: 1, ox: 0, oy: 0, dpr: 1 };
cv.addEventListener('pointerdown', (e) => {
  unlock(); cv.focus({ preventScroll: true });
  const r = cv.getBoundingClientRect();
  const wx = ((e.clientX - r.left) * geo.dpr - geo.ox) / geo.s, wy = ((e.clientY - r.top) * geo.dpr - geo.oy) / geo.s;
  if (wx < 0 || wy < 0 || wx > W || wy > H) return;
  // clicking a table, the bar or the jukebox walks there and uses it
  const st = STATIONS.find((s) => Math.hypot(s.x - wx, s.y - 10 - wy) < 22);
  if (st) { walkTo(st.x, st.y, st.id); return; }
  if (wx < 154 && wy < 70) { walkTo(Math.max(16, Math.min(118, wx)), 72, 'bar'); return; }
  if (wx > 292 && wy > 134) { walkTo(288, 168, 'jukebox'); return; }
  walkTo(wx, Math.max(64, wy + 4));
});

const hold = (el, on, off) => {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); el.setPointerCapture?.(e.pointerId); el.classList.add('on'); on(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { el.classList.remove('on'); off && off(); });
};
hold($('aDrink'), () => setSip(true), () => setSip(false));
$('aUse').addEventListener('click', () => { unlock(); use(); });
$('aCheers').addEventListener('click', () => { unlock(); cheers(); });
$('aWave').addEventListener('click', () => { unlock(); wave(); });
$('aDance').addEventListener('click', () => { unlock(); dance(); });
$('aChat').addEventListener('click', () => $('chatIn').focus());

$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = str($('chatIn').value.trim(), 120);
  if (!t) return;
  me.say = { n: me.say.n + 1, txt: t }; local.sayAt = performance.now() / 1000;
  publish({ say: me.say }); logLine(me.nm, me.col, t); $('chatIn').value = ''; $('chatIn').blur(); cv.focus({ preventScroll: true });
});

// ---------------------------------------------------------------- actions
const toasts = [];
function toast(text, t = 2.2) { toasts.push({ text, until: performance.now() / 1000 + t }); }
const particles = [];

function nearby() {
  for (const s of STATIONS) if (Math.hypot(s.x - me.x, s.y - me.y) < 16) return { kind: 'station', st: s, label: `Play ${s.name}` };
  const b = SPOTS.bar;
  if (me.x >= b.x0 && me.x <= b.x1 && me.y >= b.y0 && me.y <= b.y1) return { kind: 'bar', label: me.drink && me.lv > 0 ? 'Order another drink' : 'Order a drink' };
  if (Math.hypot(SPOTS.jukebox.x - me.x, SPOTS.jukebox.y - me.y) < 18) return { kind: 'jukebox', label: 'Jukebox: pick a song' };
  let best = null, bd = 14;
  for (const c of crowd) { const d = Math.hypot(c.x - me.x, c.y - me.y); if (d < bd) { bd = d; best = c; } }
  if (best) return { kind: 'npc', npc: best, label: best.dog ? 'Pet Muki' : `Talk to ${best.nm}` };
  return null;
}
function use(what) {
  const n = what ? (what === 'bar' ? { kind: 'bar' } : what === 'jukebox' ? { kind: 'jukebox' } : { kind: 'station', st: STATIONS.find((s) => s.id === what) }) : nearby();
  if (!n) { toast('Walk up to the bar, a table or the jukebox.'); return; }
  if (n.kind === 'bar') openDrinks();
  else if (n.kind === 'jukebox') openJukebox();
  else if (n.kind === 'npc') {
    const t = performance.now() / 1000;
    npcs.talk(n.npc, t);
    if (n.npc.dog) { sfx.good(); for (let i = 0; i < 6; i++) particles.push({ x: n.npc.x, y: n.npc.y - 10, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 20, life: 1, col: '#ff7a90' }); }
    else sfx.chat();
  }
  else if (n.st) openStation(n.st);
}
function setSip(on) {
  if (on && (!me.drink || me.lv <= 0)) { if (on && !me.sipping) toast(me.drink ? 'Your glass is empty. Visit the bar!' : 'Get a drink at the bar first.'); on = false; }
  me.sipping = on;
}
function cheers() {
  if (!me.drink) { toast('Grab a drink at the bar to raise a glass.'); return; }
  me.ch++; local.chT = performance.now() / 1000; publish({ ch: me.ch });
  // the regulars always raise a glass back
  const mate = crowd.find((c) => !c.dog && c.drink && Math.hypot(c.x - me.x, c.y - me.y) < 34);
  if (mate) setTimeout(() => {
    me.cc++; sfx.clink(); toast(`Cheers with ${mate.nm}!`);
    const mx = (mate.x + me.x) / 2, my = Math.min(mate.y, me.y) - 22;
    for (let i = 0; i < 14; i++) particles.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50 - 10, life: 0.9, col: i % 2 ? '#f2c230' : '#fff6dc' });
    npcs.talk({ id: mate.id }, performance.now() / 1000);
  }, 350);
}
function wave() { me.emo = { n: me.emo.n + 1, k: 'wave' }; local.waveUntil = performance.now() / 1000 + 2; publish({ emo: me.emo }); }
function dance() { me.emo = { n: me.emo.n + 1, k: me.emo.k === 'dance' ? '' : 'dance' }; publish({ emo: me.emo }); }

// the music: the pub shares one jukebox (me.jb); each player only chooses whether to listen
let musicOn = false;
function setMusicOn(on) {
  musicOn = setListening(on);
  $('bMusic').textContent = musicOn ? 'Music on' : 'Music off';
  $('bMusic').setAttribute('aria-pressed', String(musicOn));
}
function toggleMusic() {
  setMusicOn(!musicOn);
  if (!musicOn) toast('Music off, just for you.');
  else if (SONGS[me.jb.s]) toast(`Now playing: "${SONGS[me.jb.s].name}".`);
  else toast('The jukebox is quiet. Walk over to it to pick a song.', 3);
}
$('bMusic').addEventListener('click', toggleMusic);
function pickSong(s) {
  me.jb = { s, at: Date.now(), by: me.nm }; publish({ jb: me.jb }); setSong(s, me.jb.at);
  if (s >= 0 && !musicOn) setMusicOn(true);
  logLine('', 0, s >= 0 ? `You put on "${SONGS[s].name}".` : 'You stopped the jukebox.', true);
  sfx.thunk(); closeModal('jukebox');
}
function jukeboxUi() {
  const song = SONGS[me.jb.s];
  $('jbNow').textContent = song ? `Now playing: "${song.name}"${me.jb.by ? `, picked by ${me.jb.by}` : ''}.` : 'Nothing is playing. Pick a song for the pub.';
  for (const b of $('songList').querySelectorAll('button')) b.setAttribute('aria-current', String(Number(b.dataset.s) === me.jb.s && me.jb.s >= 0));
}
function openJukebox() {
  const list = $('songList');
  if (!list.children.length) {
    [...SONGS.map((sg, i) => [i, sg.name, sg.note]), [-1, 'Stop the music', 'Silence for everyone']].forEach(([i, name, note]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.s = i;
      const t = document.createElement('span'); t.textContent = name;
      const n = document.createElement('small'); n.textContent = note;
      b.append(t, n); b.addEventListener('click', () => pickSong(i)); list.append(b);
    });
  }
  jukeboxUi(); $('jukebox').hidden = false; list.querySelector('button')?.focus();
}

// ---------------------------------------------------------------- bartender + drinks
const tender = { x: 80, tx: 80, busy: 0, wait: 0 };
function openDrinks() {
  const list = $('drinkList'); list.innerHTML = '';
  for (const [key, d] of Object.entries(DRINKS)) {
    const b = document.createElement('button'); b.type = 'button';
    const c = document.createElement('canvas'); c.width = 6; c.height = 8;
    drawMug(c.getContext('2d'), 0, 1, key, 1);
    const t = document.createElement('span'); t.textContent = d.name;
    const s = document.createElement('small'); s.textContent = d.note; t.append(s);
    b.append(c, t);
    b.addEventListener('click', () => {
      me.drink = key; me.lv = 1; closeModal('drinks');
      tender.tx = Math.max(16, Math.min(140, me.x)); tender.busy = 1.2; sfx.pour();
      toast(`One ${d.name.toLowerCase()}, coming right up.`);
    });
    list.append(b);
  }
  $('drinks').hidden = false; list.querySelector('button')?.focus();
}
function closeModal(id) { $(id).hidden = true; if (id === 'panel') leaveStation(); cv.focus({ preventScroll: true }); }
for (const m of document.querySelectorAll('.modal')) {
  m.addEventListener('click', (e) => { if (e.target === m && m.id !== 'intro') closeModal(m.id); });
  m.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(m.id)));
}

// ---------------------------------------------------------------- minigame tables
const sess = { st: null, gid: null, game: null, phase: 'idle', t: 0, settled: null };
const gc = $('gc'), gctx = gc.getContext('2d');
const validG = (g, st) => g && typeof g === 'object' && g.s === st.id && typeof g.id === 'string' && g.id.length < 24 && Number.isFinite(g.seed) && Number.isFinite(g.at) ? g : null;
const validR = (r, gid) => r && typeof r === 'object' && r.g === gid && Number.isFinite(r.s) ? { s: clampN(r.s, 0, 1e6, 0), c: clampN(r.c, 0, 25, 0), ms: clampN(r.ms, 0, 60000, 0) } : null;

function tablePlayers(st) {
  const list = [{ peer: net.myPeer, me: true, nm: me.nm, col: me.col, g: me.g, r: me.r }];
  for (const [peer, r] of rem) if (r.p && r.p.st === st.id) list.push({ peer, me: false, nm: r.p.nm, col: r.p.col, g: r.p.g, r: r.p.r });
  return list.sort((a, b) => (a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0));
}
function openStation(st) {
  sess.st = st; sess.phase = 'idle'; sess.game = null; sess.settled = null;
  me.st = st.id; publish({ st: me.st });
  $('pTitle').textContent = st.name;
  $('pMode').textContent = st.mode === 'vs' ? 'Versus' : 'Co-op';
  $('pMode').className = 'badge ' + st.mode;
  $('pDesc').textContent = st.desc;
  $('pResults').innerHTML = '';
  $('panel').hidden = false;
  $('pStart').focus();
}
function leaveStation() {
  sess.st = null; sess.game = null; sess.phase = 'idle';
  me.st = null; publish({ st: null });
  $('quiz').hidden = true; gc.hidden = false;
}
$('pStart').addEventListener('click', () => {
  if (!sess.st) return;
  unlock();
  me.g = { s: sess.st.id, id: Math.random().toString(36).slice(2, 10), seed: (Math.random() * 2 ** 31) | 0, at: Date.now() };
  publish({ g: me.g });
});
function panelKey(e, down) {
  const k = e.key.toLowerCase();
  if (k === 'escape' && down) { closeModal('panel'); return; }
  if (sess.phase !== 'play' || !sess.game) return;
  if (k === ' ') { e.preventDefault(); if (down && !e.repeat) sess.game.press(); else if (!down) sess.game.release?.(); }
  if (down && /^[1-4]$/.test(k) && sess.game.key) sess.game.key(+k - 1);
}
gc.addEventListener('pointerdown', (e) => {
  e.preventDefault(); unlock(); gc.setPointerCapture?.(e.pointerId);
  const r = gc.getBoundingClientRect();
  if (sess.phase === 'play') sess.game?.press(((e.clientX - r.left) / r.width) * 200, ((e.clientY - r.top) / r.height) * 120);
});
for (const ev of ['pointerup', 'pointercancel']) gc.addEventListener(ev, () => { if (sess.phase === 'play') sess.game?.release?.(); });

function updateTable(dt) {
  const st = sess.st; if (!st) return;
  const players = tablePlayers(st), host = players[0];
  const hg = validG(host.g, st);
  if (hg && hg.id !== sess.gid) {
    sess.gid = hg.id;
    if (host.me || Math.abs(Date.now() - hg.at) < 30000) {
      sess.game = makeGame(st.id, hg.seed, me); sess.phase = 'count'; sess.t = 3; sess.settled = null;
      me.r = null; publish({ r: null }); sfx.beep();
    } else sess.phase = 'idle';
  }
  if (sess.phase === 'count') { const before = Math.ceil(sess.t); sess.t -= dt; if (Math.ceil(sess.t) !== before && sess.t > 0) sfx.beep(); if (sess.t <= 0) { sess.phase = 'play'; sfx.good(); } }
  else if (sess.phase === 'play') {
    sess.game.update(dt);
    if (sess.game.done) { sess.phase = 'done'; me.r = { g: sess.gid, ...sess.game.result() }; publish({ r: me.r }); }
  }
  const dom = sess.game?.dom && sess.phase !== 'count' && sess.phase !== 'idle';
  $('quiz').hidden = !dom; gc.hidden = dom;
  if (!dom) drawTable(st);
  panelUi(st, players, host);
}
function drawTable(st) {
  const c = gctx;
  if (sess.game && sess.phase !== 'idle') sess.game.draw(c);
  else { c.fillStyle = '#2a190f'; c.fillRect(0, 0, 200, 120); c.fillStyle = '#3a2418'; for (let x = 0; x < 200; x += 8) c.fillRect(x, 0, 4, 120); }
  if (sess.phase === 'idle') {
    const t = st.name.toUpperCase(); text3(c, t, 100 - text3w(t, 3) / 2, 40, '#f2a33a', 3);
    const s = st.mode === 'vs' ? 'HEAD TO HEAD' : 'TEAM GAME'; text3(c, s, 100 - text3w(s, 1) / 2, 64, st.mode === 'vs' ? '#ff5470' : '#7fd36b');
  }
  if (sess.phase === 'count') {
    c.fillStyle = 'rgba(18,10,6,.6)'; c.fillRect(0, 0, 200, 120);
    const n = String(Math.max(1, Math.ceil(sess.t))); text3(c, n, 100 - text3w(n, 8) / 2, 40, '#f6e7c8', 8);
  }
}
let uiT = 0;
function panelUi(st, players, host) {
  uiT -= 1; if (uiT > 0) return; uiT = 6;
  const ul = $('pPlayers'); ul.innerHTML = '';
  for (const p of players) {
    const li = document.createElement('li'); const d = document.createElement('span'); d.className = 'dot'; d.style.background = SHIRTS[p.col];
    li.append(d, document.createTextNode(p.me ? `${p.nm} (you)` : p.nm)); ul.append(li);
  }
  const btn = $('pStart');
  const canStart = host.me && sess.phase !== 'count' && sess.phase !== 'play';
  btn.hidden = sess.phase === 'count' || sess.phase === 'play';
  btn.disabled = !canStart;
  btn.textContent = host.me ? (sess.game ? 'Play again' : 'Start round') : `Waiting for ${host.nm} to start`;

  let status = '';
  if (sess.phase === 'idle') status = players.length > 1 ? `${players.length} at the table.` : (net.live ? 'Waiting for friends? You can also play on your own.' : 'Playing solo.');
  else if (sess.phase === 'count') status = 'Get ready…';
  else status = sess.game.status();
  $('pStatus').textContent = status;

  // results of this round
  const box = $('pResults'); box.innerHTML = '';
  if (sess.phase !== 'done' && sess.phase !== 'play') return;
  const res = [], waiting = [];
  for (const p of players) { const r = validR(p.r, sess.gid); if (r) res.push({ nm: p.nm, me: p.me, res: r }); else waiting.push(p.nm); }
  if (!res.length) return;
  const sd = standings(st, res, players.length);
  if (sd.team) {
    const t = document.createElement('div'); t.className = 'team';
    const pct = Math.min(100, (sd.team.total / Math.max(1, sd.team.max)) * 100), goal = Math.min(100, (sd.team.goal / Math.max(1, sd.team.max)) * 100);
    const label = document.createElement('div');
    label.textContent = (waiting.length ? 'Team so far: ' : sd.team.win ? 'Team win! ' : 'So close. ') + sd.team.label;
    const bar = document.createElement('div'); bar.className = 'bar';
    const fill = document.createElement('i'); fill.style.width = pct + '%';
    const mark = document.createElement('s'); mark.style.left = goal + '%';
    bar.append(fill, mark); t.append(label, bar); box.append(t);
  }
  sd.sorted.forEach((r, i) => {
    const row = document.createElement('div'); row.className = 'r' + (r.me ? ' me' : '');
    const place = 1 + sd.sorted.filter((o) => o.res.s > r.res.s).length;   // ties share a place
    const pos = document.createElement('span'); pos.className = 'pos'; pos.textContent = st.mode === 'vs' ? `${place}.` : '·';
    const nm = document.createElement('span'); nm.textContent = r.me ? `${r.nm} (you)` : r.nm;
    const sc = document.createElement('span'); sc.textContent = sess.game.label(r.res);
    row.append(pos, nm, sc); box.append(row);
  });
  if (waiting.length) { const w = document.createElement('div'); w.className = 'wait'; w.textContent = `Still playing: ${waiting.join(', ')}`; box.append(w); }
  else if (sess.phase === 'done' && sess.settled !== sess.gid) {
    sess.settled = sess.gid;
    const mine = res.find((r) => r.me);
    const won = sd.team ? sd.team.win : res.length > 1 && mine && mine.res.s >= sd.sorted[0].res.s;
    if (won) { me.w++; publish({ w: me.w }); sfx.win(); toast(sd.team ? 'Team win! Drinks are on the house.' : `You win ${st.name}!`, 3); }
  }
}

// ---------------------------------------------------------------- profile
function swatches(el, colors, key) {
  el.innerHTML = '';
  colors.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `${key} ${i + 1}`);
    b.setAttribute('aria-pressed', String(me[key] === i));
    b.addEventListener('click', () => { me[key] = i; swatches(el, colors, key); drawPreview(); });
    el.append(b);
  });
}
function hats() {
  const el = $('swHat'); el.innerHTML = '';
  HATS.forEach((h, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = h; b.setAttribute('aria-pressed', String(me.hat === i));
    b.addEventListener('click', () => { me.hat = i; hats(); drawPreview(); }); el.append(b);
  });
}
function drawPreview() {
  const c = $('preview').getContext('2d'); c.clearRect(0, 0, 40, 40);
  c.fillStyle = '#3a2418'; c.fillRect(0, 30, 40, 10);
  drawChar(c, 20, 34, { col: me.col, skin: me.skin, hat: me.hat, dir: 0, drink: 'lager', lv: 1 }, 0);
}
let introSaved = null;   // look before editing, restored on cancel
function openIntro() {
  const again = local.entered;
  introSaved = { col: me.col, skin: me.skin, hat: me.hat };
  $('introTitle').textContent = again ? 'Change your name and look' : 'Welcome! What\'s your name?';
  $('enter').textContent = again ? 'Save' : 'Walk in';
  $('introX').hidden = !again;
  $('nick').value = me.nm; $('nickErr').hidden = true;
  swatches($('swShirt'), SHIRTS, 'col'); swatches($('swSkin'), SKINS, 'skin'); hats(); drawPreview();
  $('intro').hidden = false; $('nick').focus(); $('nick').select();
}
function closeIntro() {
  if (!local.entered) return;
  if (introSaved) Object.assign(me, introSaved);
  $('intro').hidden = true; cv.focus({ preventScroll: true });
}
const cleanName = (v) => str(v, 16).replace(/\s+/g, ' ').trim();
function nameError(nm) {
  if (!nm) return 'Please type a name, so your friends know who you are.';
  const low = nm.toLowerCase();
  for (const [, r] of rem) if (r.p && r.p.nm.toLowerCase() === low) return `Someone in this pub is already called ${r.p.nm}. Try another name.`;
  return '';
}
$('enter').addEventListener('click', () => {
  unlock();
  const nm = cleanName($('nick').value), err = nameError(nm);
  if (err) { $('nickErr').textContent = err; $('nickErr').hidden = false; $('nick').focus(); return; }
  const old = me.nm, first = !local.entered;
  me.nm = nm; introSaved = null;
  try { localStorage.setItem('pixelpub.profile', JSON.stringify({ nm: me.nm, col: me.col, skin: me.skin, hat: me.hat })); } catch (e) {}
  local.entered = true;
  publish({ nm: me.nm, col: me.col, skin: me.skin, hat: me.hat });
  $('intro').hidden = true; cv.focus({ preventScroll: true });
  if (first) toast(`Welcome to the Pixel Pub, ${me.nm}!`, 3);
  else if (old !== me.nm) { logLine('', 0, `You are now called ${me.nm}.`, true); toast(`You are now called ${me.nm}.`); }
});
$('nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('enter').click(); else if (e.key === 'Escape') closeIntro(); });
$('nick').addEventListener('input', () => { $('nickErr').hidden = true; });
$('introX').addEventListener('click', closeIntro);
$('bProfile').addEventListener('click', openIntro);
// the sidebar is rebuilt often, so listen on the list itself
$('who').addEventListener('pointerdown', (e) => { if (e.target.closest('.you-row')) openIntro(); });

// ---------------------------------------------------------------- movement
const blocked = (x, y) => BLOCKS.some((b) => x >= b.x0 - 3 && x < b.x1 + 3 && y >= b.y0 && y < b.y1 + 2);
// walking by click: breadth-first search on a 4 px grid, so people go around tables
const GS = 4, GW = W / GS, GH = H / GS;
const open = new Uint8Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) open[j * GW + i] = blocked(i * GS + 2, j * GS + 2) ? 0 : 1;
function nearestOpen(i, j) {
  for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < GW && y < GH && open[y * GW + x]) return [x, y];
  }
  return null;
}
function findPath(fx, fy, tx, ty) {
  const s = nearestOpen(Math.floor(fx / GS), Math.floor(fy / GS)), e = nearestOpen(Math.floor(tx / GS), Math.floor(ty / GS));
  if (!s || !e) return null;
  const from = new Int32Array(GW * GH).fill(-1), si = s[1] * GW + s[0], ei = e[1] * GW + e[0];
  const q = [si]; from[si] = si;
  for (let h = 0; h < q.length && from[ei] < 0; h++) {
    const c = q[h], cx = c % GW, cy = (c / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      const n = y * GW + x; if (from[n] >= 0 || !open[n]) continue;
      if (dx && dy && (!open[cy * GW + x] || !open[y * GW + cx])) continue;   // no cutting corners
      from[n] = c; q.push(n);
    }
  }
  if (from[ei] < 0) return null;
  const cells = []; for (let c = ei; c !== si; c = from[c]) cells.push(c);
  const pts = cells.reverse().map((c) => ({ x: (c % GW) * GS + 2, y: ((c / GW) | 0) * GS + 2 }));
  // drop waypoints we can walk straight past
  const out = [];
  let ax = fx, ay = fy;
  for (let k = 0; k < pts.length; k++) {
    const nx = pts[k + 1]; if (nx && clear(ax, ay, nx.x, nx.y)) continue;
    out.push(pts[k]); ax = pts[k].x; ay = pts[k].y;
  }
  if (!blocked(tx, ty) && clear(ax, ay, tx, ty)) out.push({ x: tx, y: ty });
  return out;
}
function clear(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
  for (let k = 1; k <= n; k++) if (blocked(ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false;
  return true;
}
const npcs = createNpcs({ findPath, blocked });
let crowd = [];   // regulars + dog this frame

function walkTo(x, y, useId) {
  const path = findPath(me.x, me.y, x, y);
  local.target = path && path.length ? { path, use: useId } : (useId ? { path: [], use: useId } : null);
}
function move(dt, t) {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx--;
  if (keys.has('d') || keys.has('arrowright')) dx++;
  if (keys.has('w') || keys.has('arrowup')) dy--;
  if (keys.has('s') || keys.has('arrowdown')) dy++;
  if (dx || dy) local.target = null;
  else if (local.target) {
    const wp = local.target.path[0];
    if (!wp) { const u = local.target.use; local.target = null; if (u) use(u); }
    else {
      const ex = wp.x - me.x, ey = wp.y - me.y, d = Math.hypot(ex, ey);
      if (d < 2) local.target.path.shift(); else { dx = ex / d; dy = ey / d; }
    }
  }
  me.moving = !!(dx || dy);
  if (!me.moving) return;
  const len = Math.hypot(dx, dy); dx /= len; dy /= len;
  const wob = Math.min(1, me.bz / 100) * (local.target ? 0.2 : 0.55);   // a few pints make the walk a little wavy
  const wx = dx - dy * Math.sin(t * 5) * wob, wy = dy + dx * Math.sin(t * 5) * wob;
  const sp = 62 * dt;
  const nx = me.x + wx * sp, ny = me.y + wy * sp;
  let moved = false;
  if (!blocked(nx, me.y)) { me.x = nx; moved = true; }
  if (!blocked(me.x, ny)) { me.y = ny; moved = true; }
  if (!moved && local.target) {
    // stuck right next to where we were heading (the jukebox's front edge, say): still use it
    const tg = local.target, end = tg.path[tg.path.length - 1];
    local.target = null;
    if (tg.use && end && tg.path.length <= 2 && Math.hypot(end.x - me.x, end.y - me.y) < 10) use(tg.use);
  }
  me.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  if (me.emo.k === 'dance') { me.emo = { n: me.emo.n + 1, k: '' }; }
}

// ---------------------------------------------------------------- frame
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
  const t = nowMs / 1000;
  syncPeers(t);
  crowd = npcs.update(Date.now() / 1000, t);
  if ($('panel').hidden && $('drinks').hidden && $('intro').hidden) move(dt, t); else me.moving = false;

  // drinking
  if (me.sipping && me.drink && me.lv > 0) {
    me.lv = Math.max(0, me.lv - dt / 9);
    me.bz = Math.min(100, me.bz + dt * DRINKS[me.drink].abv * 3.2);
    if (t > local.sipSound) { sfx.sip(); local.sipSound = t + 0.7; }
    if (me.lv <= 0) { me.sipping = false; toast('Empty glass. Another round at the bar?'); }
  }
  me.bz = Math.max(0, me.bz - dt * 0.5);
  if (local.waveUntil && t > local.waveUntil && me.emo.k === 'wave') { local.waveUntil = 0; me.emo = { n: me.emo.n + 1, k: '' }; }

  // cheers: two raised glasses within reach at about the same moment
  if (t - local.chT < 1.5) {
    for (const [, r] of rem) {
      if (!r.p || r.matched === me.ch) continue;
      if (Math.abs(r.chAt - local.chT) < 1.5 && Math.hypot(r.p.x - me.x, r.p.y - me.y) < 34 && r.p.dr) {
        r.matched = me.ch; me.cc++; sfx.clink(); toast(`Cheers with ${r.p.nm}!`);
        const mx = (r.p.x + me.x) / 2, my = Math.min(r.p.y, me.y) - 22;
        for (let i = 0; i < 18; i++) particles.push({ x: mx, y: my, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50 - 10, life: 0.9, col: i % 2 ? '#f2c230' : '#fff6dc' });
      }
    }
  }
  if (sess.st) updateTable(dt);

  publish({ x: Math.round(me.x), y: Math.round(me.y), dir: me.dir, mv: me.moving, dr: me.drink, lv: Math.round(me.lv * 20) / 20, bz: Math.round(me.bz / 5) * 5, sp: me.sipping, emo: me.emo, cc: me.cc });

  // bartender
  if (tender.busy > 0) tender.busy -= dt;
  else { tender.wait -= dt; if (tender.wait <= 0) { tender.tx = 16 + Math.random() * 124; tender.wait = 3 + Math.random() * 4; } }
  const tdx = tender.tx - tender.x; tender.x += Math.sign(tdx) * Math.min(Math.abs(tdx), dt * 30);

  draw(t, dt);
  if ((frameN++ & 15) === 0) sidebar();
  requestAnimationFrame(frame);
}
let frameN = 0;

function draw(t, dt) {
  lc.imageSmoothingEnabled = false;
  lc.drawImage(bg, 0, 0);
  drawAmbient(lc, t, rnd);
  // bartender behind the counter, then the counter over his legs
  drawChar(lc, tender.x, 48, { bartender: true, dir: Math.abs(tender.tx - tender.x) > 1 ? (tender.tx < tender.x ? 2 : 3) : 0, moving: Math.abs(tender.tx - tender.x) > 1, drink: tender.busy > 0 ? 'lager' : null, lv: 1 - Math.max(0, tender.busy) / 1.2 }, t);
  lc.drawImage(bg, 0, 44, 158, 23, 0, 44, 158, 23);

  const people = [];
  people.push({ me: true, x: me.x, y: me.y, nm: me.nm, col: me.col, o: { col: me.col, skin: me.skin, hat: me.hat, dir: me.dir, moving: me.moving, drink: me.drink, lv: me.lv, bz: me.bz,
    raise: me.sipping || t - local.chT < 1.2, dance: me.emo.k === 'dance', wave: me.emo.k === 'wave' }, sayAt: local.sayAt, say: me.say.txt });
  for (const [, r] of rem) {
    const p = r.p; if (!p) continue;
    const k = Math.min(1, dt * 12); r.x += (p.x - r.x) * k; r.y += (p.y - r.y) * k;
    if (Math.hypot(p.x - r.x, p.y - r.y) > 40) { r.x = p.x; r.y = p.y; }
    people.push({ x: r.x, y: r.y, nm: p.nm, col: p.col, o: { col: p.col, skin: p.skin, hat: p.hat, dir: p.dir, moving: p.mv, drink: p.dr, lv: p.lv, bz: p.bz,
      raise: p.sp || t - r.chAt < 1.2, dance: p.emoK === 'dance', wave: p.emoK === 'wave' }, sayAt: r.sayAt, say: r.sayTxt });
  }
  for (const c of crowd) people.push(c.dog ? { npc: true, dog: c, x: c.x, y: c.y, nm: '', o: {}, say: c.say, sayAt: c.say ? t : -1e9 }
    : { npc: true, x: c.x, y: c.y, nm: c.nm, o: c.o, say: c.say, sayAt: c.say ? t : -1e9 });
  people.sort((a, b) => a.y - b.y);
  for (const p of people) {
    if (p.dog) drawDog(lc, p.x, p.y, p.dog, t);
    else drawChar(lc, p.x, p.y, p.o, t + (p.me ? 0 : p.x * 0.01));
  }

  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt; lc.fillStyle = p.col; lc.fillRect(p.x | 0, p.y | 0, 1, 1); }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
  const goal = local.target?.path[local.target.path.length - 1];
  if (goal) { lc.fillStyle = 'rgba(242,163,58,.8)'; const b = Math.floor(t * 4) % 2; lc.fillRect(goal.x - 2 - b, goal.y, 2, 1); lc.fillRect(goal.x + 1 + b, goal.y, 2, 1); }
  drawLights(lc, t);

  // scale up to the screen
  const dpr = Math.min(3, window.devicePixelRatio || 1), cw = Math.max(1, Math.round(view.clientWidth * dpr)), ch = Math.max(1, Math.round(view.clientHeight * dpr));
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const fit = Math.min(cw / W, ch / H), s = fit >= 2 ? Math.floor(fit) : fit;
  const ox = Math.round((cw - W * s) / 2), oy = Math.round((ch - H * s) / 2);
  geo = { s, ox, oy, dpr };
  ctx.fillStyle = '#120a06'; ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(lo, ox, oy, W * s, H * s);

  // names, speech bubbles, prompts: drawn sharp at screen resolution
  const fs = Math.max(12 * dpr, Math.round(s * 4.4));
  ctx.font = `600 ${fs}px "Pixelify Sans", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  for (const p of people) {
    const sx = ox + p.x * s, sy = oy + (p.y - (p.dog ? 10 : p.o.hat === 3 ? 26 : 23)) * s;
    if (p.nm) {
      ctx.lineWidth = Math.max(3, fs / 4); ctx.strokeStyle = 'rgba(18,10,6,.9)'; ctx.strokeText(p.nm, sx, sy);
      ctx.fillStyle = p.me ? '#f2a33a' : p.npc ? '#b8a283' : '#f6e7c8'; ctx.fillText(p.nm, sx, sy);
    }
    if (p.say && t - p.sayAt < 6) bubble(p.say, sx, sy - fs * 1.2, fs, cw);
  }
  const n = $('panel').hidden && $('drinks').hidden ? nearby() : null;
  const tips = [];
  if (n) tips.push(`E  ${n.label}`);
  const now = performance.now() / 1000;
  for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i].until < now) toasts.splice(i, 1);
  if (toasts.length) tips.push(toasts[toasts.length - 1].text);
  tips.forEach((tip, i) => pill(tip, cw / 2, ch - fs * (1.1 + i * 2.1), fs, i === 0 && n ? '#f2a33a' : '#f6e7c8'));
}
function wrap(text, maxW) {
  const words = text.split(/\s+/), lines = []; let cur = '';
  for (const w of words) { const tryL = cur ? cur + ' ' + w : w; if (ctx.measureText(tryL).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tryL; }
  if (cur) lines.push(cur);
  return lines.slice(0, 4);
}
function bubble(text, x, y, fs, cw) {
  const maxW = Math.min(cw * 0.4, fs * 14), lines = wrap(text, maxW), lh = fs * 1.15;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs, h = lines.length * lh + fs * 0.6;
  const bx = Math.max(4, Math.min(cw - w - 4, x - w / 2)), by = y - h;
  ctx.fillStyle = '#fbf3e2'; ctx.strokeStyle = '#1a100b'; ctx.lineWidth = Math.max(2, fs / 7);
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, fs / 3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - fs / 3, by + h - 1); ctx.lineTo(x, by + h + fs / 2); ctx.lineTo(x + fs / 3, by + h - 1); ctx.fill();
  ctx.fillStyle = '#2a190f'; lines.forEach((l, i) => ctx.fillText(l, bx + w / 2, by + fs * 0.3 + lh * (i + 0.85)));
}
function pill(text, x, y, fs, col) {
  const w = ctx.measureText(text).width + fs * 1.4, h = fs * 1.7;
  ctx.fillStyle = 'rgba(18,10,6,.85)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h * 0.72, w, h, h / 2); ctx.fill();
  ctx.fillStyle = col; ctx.fillText(text, x, y + fs * 0.1);
}

// ---------------------------------------------------------------- sidebar
function sidebar() {
  const ul = $('who'); ul.innerHTML = '';
  const rows = [{ nm: me.nm, col: me.col, dr: me.drink, cc: me.cc, w: me.w, st: me.st, you: true }];
  for (const [, r] of rem) if (r.p) rows.push({ nm: r.p.nm, col: r.p.col, dr: r.p.dr, cc: r.p.cc, w: r.p.w, st: r.p.st });
  for (const r of rows) {
    const li = document.createElement('li');
    const d = document.createElement('span'); d.className = 'dot'; d.style.background = SHIRTS[r.col];
    const n = document.createElement('span'); n.textContent = r.you ? (r.nm ? `${r.nm} (you)` : 'You') : r.nm; if (r.you) n.className = 'you';
    const st = STATIONS.find((s) => s.id === r.st);
    const m = document.createElement('span'); m.className = 'meta';
    m.textContent = [st ? `at ${st.name}` : r.dr ? DRINKS[r.dr].name : '', r.cc ? `${r.cc} cheer${r.cc === 1 ? '' : 's'}` : '', r.w ? `${r.w} win${r.w === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    if (r.you) { li.className = 'you-row'; li.title = 'Change your name and look'; }
    li.append(d, n, m); ul.append(li);
  }
  const cnt = $('count');
  if (net.mode === 'web' && !net.connected) cnt.textContent = 'Connecting…';
  else if (!net.live) cnt.textContent = 'Just you tonight';
  else {
    cnt.textContent = `${rows.length} in the pub`;
    if (net.online) { const b = document.createElement('b'); b.textContent = ` · ● ${Math.max(net.online, rows.length)} online`; b.title = 'Players in every Pixel Pub right now, private pubs included'; cnt.append(b); }
  }
  roomUi();
}
let roomUiMode = '';
function roomUi() {
  if (!net.ready) return;
  const mode = net.mode + (net.mode === 'solo' && window.claude ? '-claude' : '');
  if (mode === roomUiMode) return;
  roomUiMode = mode;
  const note = $('roomNote'); note.innerHTML = ''; note.hidden = true;
  $('bInvite').hidden = net.mode !== 'web';
  if (net.mode === 'web') {
    const room = roomName();
    note.append(room === 'main' ? 'You are in the main pub, open to anyone with the link.' : `You are in the private pub "${room}". Only people with this link can come in.`);
    const b = document.createElement('button'); b.type = 'button';
    b.textContent = room === 'main' ? 'Open a private pub' : 'Back to the main pub';
    b.addEventListener('click', () => { location.hash = room === 'main' ? Math.random().toString(36).slice(2, 8) : ''; });
    note.append(document.createElement('br'), b); note.hidden = false;
  } else if (mode === 'solo-claude') {
    const a = document.createElement('a'); a.href = PUBLIC_URL; a.textContent = 'the public Pixel Pub'; a.target = '_blank'; a.rel = 'noopener';
    note.append('Drinking alone? Anyone can join you at ', a, ', no account needed.'); note.hidden = false;
  }
}
$('bInvite').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Invite link copied. Send it to your friends!'); }
  catch (e) { toast(location.href, 6); }
});

// ---------------------------------------------------------------- start
function start(saved) {
  if (saved && typeof saved === 'object') {
    if (Number.isFinite(saved.x) && Number.isFinite(saved.y) && !blocked(saved.x, saved.y)) { me.x = saved.x; me.y = saved.y; }
    if (DRINKS[saved.drink]) { me.drink = saved.drink; me.lv = clampN(saved.lv, 0, 1, 0); }
    me.bz = clampN(saved.bz, 0, 100, 0); me.w = clampN(saved.w, 0, 1e6, 0) | 0; me.cc = clampN(saved.cc, 0, 1e6, 0) | 0;
  }
  publishAll();
  for (const k of ['col', 'skin', 'hat']) local.sent[k] = JSON.stringify(me[k]);
  if (local.entered) local.sent.nm = JSON.stringify(me.nm);
  net.init();
  logLine('', 0, 'You walked into the Pixel Pub.', true);
  if (!local.entered) openIntro();
  else toast(`Welcome back, ${me.nm}! Change your name with Name & look.`, 3.5);
  sidebar();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ x: Math.round(me.x), y: Math.round(me.y), drink: me.drink, lv: me.lv, bz: me.bz, w: me.w, cc: me.cc }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
window.__pubStarted = true;   // the page's can't-load message checks this
