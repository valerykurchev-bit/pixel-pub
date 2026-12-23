// The regulars and the pub dog. They follow a timeline computed from the wall clock, so every
// player's screen shows them in the same places without sending anything over the network.
import { SHIRTS, SKINS, HATS, DRINKS, mulberry } from './art.js?v=202612231523';

const POIS = [
  { x: 28, y: 74, k: 'bar' }, { x: 52, y: 74, k: 'bar' }, { x: 76, y: 74, k: 'bar' }, { x: 100, y: 74, k: 'bar' },
  { x: 196, y: 94, k: 'fire' }, { x: 214, y: 92, k: 'fire' }, { x: 236, y: 96, k: 'fire' },
  { x: 276, y: 124, k: 'dance' }, { x: 262, y: 146, k: 'dance' }, { x: 282, y: 160, k: 'dance' },
  { x: 262, y: 104, k: 'darts' }, { x: 308, y: 112, k: 'darts' },
  { x: 40, y: 104, k: 'table' }, { x: 120, y: 144, k: 'table' }, { x: 26, y: 146, k: 'table' },
  { x: 156, y: 128, k: 'table' }, { x: 222, y: 146, k: 'table' },
  { x: 150, y: 100, k: 'mid' }, { x: 240, y: 170, k: 'mid' }, { x: 70, y: 166, k: 'mid' },
];
const REGULARS = [
  { nm: 'Kalju', col: 0, skin: 1, hat: 2, flirt: false },
  { nm: 'Aino', col: 5, skin: 0, hat: 0, flirt: true },
  { nm: 'Ruslan', col: 3, skin: 2, hat: 1, flirt: false },
  { nm: 'Merike', col: 6, skin: 1, hat: 5, flirt: true },
  { nm: 'Jaak', col: 7, skin: 3, hat: 3, flirt: false },
  { nm: 'Olga', col: 4, skin: 0, hat: 1, flirt: false },
];
const LINES = {
  any: ['Terviseks!', 'Is it still snowing out there?', 'Best pub in town, honestly.', 'I came for one drink. Three hours ago.',
    'My round next!', 'Who put this song on?', 'One more and I\'m going home.', 'This stout is basically dinner.',
    'Did you try the quiz? I know every capital.', 'I once hit three bullseyes in a row. Nobody saw it.',
    'The bartender pours a perfect pint.', 'Nice hat!', 'Same time next week?'],
  bar: ['Another one, please!', 'What\'s on tap tonight?', 'Put it on my tab.'],
  fire: ['Ahh, warm at last.', 'Nothing beats a fire in December.', 'I could sleep right here.'],
  dance: ['This is my song!', 'Come on, dance with us!', 'Watch this move!'],
  darts: ['Go on, aim for the bull!', 'So close!', 'My turn next.'],
  table: ['Did you hear about the new place on the corner?', 'Cheers to Friday!', 'Pass the snacks?'],
  flirt: ['Care to dance?', 'Love the outfit.', 'Buy me a lemonade sometime?', 'You\'ve got great taste in hats.'],
};
const TALK = ['Good to see you!', 'Have you met the dog? Her name is Muki.', 'The pour challenge is harder than it looks.',
  'Grab a drink and come say cheers.', 'I\'m terrible at darts, but I love it.', 'The quiz team needs you!', 'Tere! Welcome in.'];

const SPEED = 26, SLOT = 15;
const hash = (a, b, c = 0) => mulberry((a * 73856093) ^ (b * 19349663) ^ (c * 83492791))();

export function createNpcs({ findPath, blocked }) {
  const pois = POIS.filter((p) => !blocked(p.x, p.y));
  const cache = new Map();
  function route(a, b) {
    const key = a + '>' + b;
    if (!cache.has(key)) {
      const A = pois[a], B = pois[b];
      const pts = [{ x: A.x, y: A.y }, ...(findPath(A.x, A.y, B.x, B.y) || [{ x: B.x, y: B.y }])];
      let len = 0; const seg = [];
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); len += d; }
      cache.set(key, { pts, seg, len });
    }
    return cache.get(key);
  }
  const pick = (k, n, kinds) => {
    const list = kinds ? pois.map((p, i) => [p, i]).filter(([p]) => kinds.includes(p.k)).map(([, i]) => i) : pois.map((_, i) => i);
    return list[Math.floor(hash(k + 11, n) * list.length)];
  };
  function along(r, d) {
    for (let i = 0; i < r.seg.length; i++) {
      if (d <= r.seg[i]) { const a = r.pts[i], b = r.pts[i + 1], f = r.seg[i] ? d / r.seg[i] : 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dx: b.x - a.x, dy: b.y - a.y }; }
      d -= r.seg[i];
    }
    const e = r.pts[r.pts.length - 1]; return { x: e.x, y: e.y, dx: 0, dy: 0 };
  }
  const dirOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0));

  const replies = new Map();   // id -> { text, until }: what an NPC says when you talk to them (only on your screen)

  function update(T, t) {
    const out = [];
    REGULARS.forEach((r, k) => {
      const tt = T + k * 4.7, n = Math.floor(tt / SLOT), f = tt - n * SLOT;
      const from = pick(k, n - 1, r.flirt && hash(k, n - 1, 9) < 0.5 ? ['dance', 'bar'] : null);
      const to = pick(k, n, r.flirt && hash(k, n, 9) < 0.5 ? ['dance', 'bar'] : null);
      const rt = route(from, to), walked = f * SPEED, moving = walked < rt.len;
      const p = along(rt, Math.min(walked, rt.len)), spot = pois[to];
      const keys = Object.keys(DRINKS), dk = hash(k, Math.floor(n / 3), 3) < 0.8 ? keys[Math.floor(hash(k, Math.floor(n / 3), 4) * 4)] : null;
      let dir = moving ? dirOf(p.dx, p.dy) : spot.k === 'bar' || spot.k === 'fire' || spot.k === 'darts' ? 1 : Math.floor(hash(k, n, 5) * 4);
      const arrive = rt.len / SPEED;
      const talking = !moving && hash(k, n, 6) < 0.55 && f > arrive + 1 && f < arrive + 5.5;
      const pool = r.flirt && hash(k, n, 8) < 0.5 ? LINES.flirt : hash(k, n, 7) < 0.5 ? LINES[spot.k] || LINES.any : LINES.any;
      let say = talking ? pool[Math.floor(hash(k, n, 2) * pool.length)] : '';
      const rep = replies.get(r.nm); if (rep && rep.until > t) say = rep.text;
      out.push({
        id: r.nm, npc: true, nm: r.nm, x: p.x, y: p.y, drink: dk,
        o: { col: r.col, skin: r.skin, hat: r.hat, dir, moving, drink: dk, lv: dk ? 1 - (n % 3 + f / SLOT) / 3 : 0, bz: 30,
          dance: !moving && spot.k === 'dance', raise: !!dk && !moving && Math.sin(tt * 0.9 + k) > 0.92 },
        say,
      });
    });
    // Muki the dog: naps by the fire, then trots off to visit people
    const tt = T + 2.3, n = Math.floor(tt / 11), f = tt - n * 11;
    const nap = hash(99, n) < 0.35;
    const from = pick(99, n - 1, hash(99, n - 1) < 0.35 ? ['fire'] : ['mid', 'table', 'dance', 'bar']), to = pick(99, n, nap ? ['fire'] : ['mid', 'table', 'dance', 'bar']);
    const rt = route(from, to), walked = f * 40, moving = walked < rt.len, p = along(rt, Math.min(walked, rt.len));
    const rep = replies.get('Muki');
    out.push({ id: 'Muki', npc: true, dog: true, nm: 'Muki', x: p.x, y: p.y, moving, dir: moving ? dirOf(p.dx, p.dy) : 3, sleep: !moving && nap,
      say: rep && rep.until > t ? rep.text : (!moving && !nap && hash(99, n, 2) < 0.3 && f - rt.len / 40 > 1 && f - rt.len / 40 < 3 ? 'Woof!' : '') });
    return out;
  }

  function talk(npc, t) {
    const text = npc.dog ? ['*happy tail wagging*', '*rolls over for belly rubs*', 'Woof! Woof!'][Math.floor(Math.random() * 3)] : TALK[Math.floor(Math.random() * TALK.length)];
    replies.set(npc.id, { text, until: t + 4 });
    return text;
  }
  return { update, talk };
}

// a small brown dog, feet at (x, y)
export function drawDog(ctx, x, y, d, t) {
  const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), w, h); };
  const cx = Math.round(x), cy = Math.round(y), left = d.dir === 2;
  R(cx - 5, cy - 1, 10, 2, 'rgba(0,0,0,.3)');
  if (d.sleep) {
    R(cx - 5, cy - 4, 9, 3, '#9a6a3c'); R(left ? cx - 7 : cx + 3, cy - 4, 4, 3, '#9a6a3c'); R(left ? cx - 7 : cx + 5, cy - 4, 1, 2, '#4a2d18');
    if (Math.floor(t * 1.5) % 3 === 0) R(cx + (left ? -9 : 7), cy - 9 - Math.floor(t * 2) % 3, 2, 1, '#f6e7c8');
    return;
  }
  const step = d.moving ? Math.floor(t * 10) % 2 : 0, wag = Math.floor(t * (d.moving ? 8 : 4)) % 2;
  R(cx - 4, cy - 6, 8, 4, '#9a6a3c');
  R(cx - 4 + step, cy - 2, 1, 2, '#6a4426'); R(cx + 3 - step, cy - 2, 1, 2, '#6a4426'); R(cx - 2 - step, cy - 2, 1, 2, '#6a4426'); R(cx + 1 + step, cy - 2, 1, 2, '#6a4426');
  const hx = left ? cx - 7 : cx + 3;
  R(hx, cy - 9, 4, 4, '#a8774a'); R(left ? hx : hx + 3, cy - 7, 1, 1, '#1a1010'); R(left ? hx - 1 : hx + 4, cy - 6, 1, 1, '#1a1010');
  R(left ? hx + 2 : hx, cy - 10, 2, 2, '#5a3720');
  R(left ? cx + 4 : cx - 5, cy - 7 - wag, 1, 2, '#9a6a3c');
  R(cx - 1, cy - 6, 2, 1, '#c0392b');
}
