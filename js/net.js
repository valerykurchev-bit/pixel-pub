// Multiplayer. Each player publishes their own state as one "presence" object (position, drink,
// chat line, minigame result); nothing else is sent, and everyone draws the room from those.
// Two transports carry it:
//  - On claude.ai, the artifact's live room (claude.use('room')).
//  - Anywhere else (a normal website), public MQTT brokers over secure WebSockets, so anyone with
//    the link can join. The pub's name comes from the link: ...#crew is a separate pub "crew".
// Without either, the pub works on its own, single-player.

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const TOPIC = 'pixel-pub-v1';
const SEND_EVERY = 80;     // ms between state updates while something changes
const HEARTBEAT = 2000;    // full state every 2 s, so newcomers and lost messages catch up
const TIMEOUT = 7000;      // a player we haven't heard from for this long has left
const ONLINE_EVERY = 10000, ONLINE_TIMEOUT = 25000;   // the "N online" count across all pubs

export const roomName = () => (decodeURIComponent(location.hash.slice(1)).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'main');

export function createNet() {
  let peers = [], myPeer = null, mode = 'solo', ready = false, online = null;
  const mine = {};          // my whole presence object
  const listeners = [];
  const notify = () => { for (const f of listeners) f({ peers }); };
  let room = null;          // claude.ai room
  let web = null;           // { clients, dirty }

  // ---- claude.ai live room ----
  async function initRoom() {
    const r = await window.claude.use('room');
    if (!r) return false;
    room = r; mode = 'room';
    room.onPeers((ch) => {
      peers = ch.peers;
      const me = peers.find((p) => p.sameTab);
      if (me) myPeer = me.peer;
      notify();
    }, () => { room = null; mode = 'solo'; peers = []; notify(); });
    if (Object.keys(mine).length) room.presence(mine).catch(() => {});
    return true;
  }

  // ---- public web: MQTT brokers ----
  async function initWeb() {
    const mqtt = (await import('../lib/mqtt.esm.js?v=202612231523')).default;
    const id = 'w' + Math.random().toString(36).slice(2, 12);
    const topic = `${TOPIC}/${roomName()}`, onlineTopic = `${TOPIC}/_online`;
    const seenOnline = new Map();   // id -> last heard (ms)
    const others = new Map();   // id -> { p, s, at }
    let seq = 0;
    myPeer = id; mode = 'web';
    const send = (t, p) => {
      const msg = JSON.stringify({ i: id, s: ++seq, t, p });
      for (const c of web.clients) if (c.connected) c.publish(topic, msg);
    };
    const rebuild = () => {
      peers = [{ peer: id, sameTab: true, isMe: true, kind: 'viewer', presence: mine },
        ...[...others].map(([peer, o]) => ({ peer, sameTab: false, isMe: false, kind: 'viewer', presence: o.p }))];
      notify();
    };
    const receive = (buf) => {
      if (buf.length > 6000) return;
      let m; try { m = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { return; }
      if (!m || typeof m.i !== 'string' || m.i === id || m.i.length > 20 || !Number.isFinite(m.s)) return;
      const o = others.get(m.i);
      if (o && m.s <= o.s) return;                 // the other broker's copy, or an old message
      if (m.t === 'bye') { others.delete(m.i); rebuild(); return; }
      if (m.t === 'hi') { setTimeout(() => send('p', mine), Math.random() * 400); }
      if (m.p && typeof m.p === 'object' && !Array.isArray(m.p)) others.set(m.i, { p: Object.freeze(m.p), s: m.s, at: Date.now() });
      else if (o) { o.s = m.s; o.at = Date.now(); }
      rebuild();
    };
    const countOnline = () => {
      const now = Date.now();
      for (const [k, at] of seenOnline) if (now - at > ONLINE_TIMEOUT) seenOnline.delete(k);
      const n = seenOnline.size + 1;
      if (n !== online) { online = n; notify(); }
    };
    const heard = (buf) => {
      if (buf.length > 200) return;
      let m; try { m = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { return; }
      if (!m || typeof m.i !== 'string' || m.i.length > 20 || m.i === id) return;
      if (m.bye) seenOnline.delete(m.i); else seenOnline.set(m.i, Date.now());
      countOnline();
    };
    setInterval(() => {
      for (const c of web.clients) if (c.connected) c.publish(onlineTopic, JSON.stringify({ i: id }));
      countOnline();
    }, ONLINE_EVERY);
    web = {
      dirty: false,
      clients: BROKERS.map((url) => {
        const c = mqtt.connect(url, { clientId: 'pp_' + id + '_' + Math.random().toString(36).slice(2, 6), clean: true, keepalive: 30, reconnectPeriod: 4000, connectTimeout: 9000 });
        c.on('connect', () => { c.subscribe([topic, onlineTopic]); send('hi', mine); c.publish(onlineTopic, JSON.stringify({ i: id })); });
        c.on('message', (t, buf) => { if (t === onlineTopic) heard(buf); else receive(buf); });
        c.on('error', () => {});
        return c;
      }),
    };
    setInterval(() => { if (web.dirty) { web.dirty = false; send('p', mine); } }, SEND_EVERY);
    setInterval(() => {
      send('p', mine);
      const now = Date.now(); let gone = false;
      for (const [k, o] of others) if (now - o.at > TIMEOUT) { others.delete(k); gone = true; }
      if (gone) rebuild();
    }, HEARTBEAT);
    addEventListener('pagehide', () => { send('bye'); for (const c of web.clients) if (c.connected) c.publish(onlineTopic, JSON.stringify({ i: id, bye: 1 })); });
    addEventListener('hashchange', () => location.reload());
    rebuild();
    return true;
  }

  async function init() {
    try {
      if (window.claude && typeof window.claude.use === 'function') await initRoom();   // claude.ai: the page can't reach anything else
      else await initWeb();
    } catch (e) { mode = 'solo'; }
    ready = true; notify();
  }

  function set(patch) {
    for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
    if (room) room.presence(patch).catch(() => {});
    if (web) web.dirty = true;
  }

  return {
    init, set,
    others: () => peers.filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.nm),
    onChange: (f) => listeners.push(f),
    get live() { return mode !== 'solo'; },
    get mode() { return mode; },
    get ready() { return ready; },
    get online() { return online; },   // players in every pub (public web only), or null
    get connected() { return mode === 'room' ? true : mode === 'web' ? web.clients.some((c) => c.connected) : false; },
    get myPeer() { return myPeer || 'me'; },
  };
}

// Presence from other players is untrusted: read it through these.
export const clampN = (v, lo, hi, d = lo) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n) : '');
