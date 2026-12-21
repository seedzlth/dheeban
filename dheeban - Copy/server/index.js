// Dheeban relay server: serves the game page and relays "presence" between the
// players of a room over Socket.io. It holds no game logic; the host's browser does.
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync, brotliCompressSync, constants as zlib } from 'node:zlib';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Server } from 'socket.io';
import { isOffensive } from '../src/blocklist.js';

const ROOM_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const MAX_PRESENCE_BYTES = 4096;
const MAX_KEYS = 8;
const MAX_ROOMS_PER_SOCKET = 4;
const MAX_PEERS_PER_ROOM = 200;
const MAX_LOBBY_PEERS = 20000; // the shared lobby ('') holds every visitor on the home page
const MAX_SOCKETS_PER_IP = 30;
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const byteLen = (o) => Buffer.byteLength(JSON.stringify(o));

// A response body kept in memory with its compressed forms and an ETag, so repeat visits get a
// tiny "304 not modified" and first visits get about a third of the bytes.
function packBody(body) {
  return {
    body,
    gz: gzipSync(body, { level: 9 }),
    br: brotliCompressSync(body, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11 } }),
    etag: `"${createHash('sha1').update(body).digest('base64url').slice(0, 20)}"`,
  };
}
function sendPacked(req, res, packed, type, cacheControl) {
  const base = { 'content-type': type, 'cache-control': cacheControl, etag: packed.etag, vary: 'accept-encoding' };
  if (req.headers['if-none-match'] === packed.etag) { res.writeHead(304, base); res.end(); return; }
  const accept = String(req.headers['accept-encoding'] || '');
  const compressible = /^(text\/|image\/svg)/.test(type);
  if (compressible && /\bbr\b/.test(accept)) { res.writeHead(200, { ...base, 'content-encoding': 'br' }); res.end(packed.br); return; }
  if (compressible && /\bgzip\b/.test(accept)) { res.writeHead(200, { ...base, 'content-encoding': 'gzip' }); res.end(packed.gz); return; }
  res.writeHead(200, base);
  res.end(packed.body);
}
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// The visitor's address as the hosting proxies saw it. The FIRST X-Forwarded-For entry is
// whatever the browser chose to send, so it is never trusted: proxies append, so the last entry
// is the one the platform's own proxy added. Cloudflare (in front of Render) sets the
// cf-connecting-ip / true-client-ip headers itself.
const header = (headers, name) => (typeof headers[name] === 'string' ? headers[name].trim() : '');
const clientIp = (headers, fallback) => {
  const direct = header(headers, 'cf-connecting-ip') || header(headers, 'true-client-ip');
  if (direct) return direct;
  const fwd = header(headers, 'x-forwarded-for').split(',').map((x) => x.trim()).filter(Boolean);
  return fwd[fwd.length - 1] || fallback || '?';
};
const LOBBY_MIN_MS = 1000; // a socket may change its lobby advert at most once a second
const MAX_ADV_BYTES = 200;

// Analytics snippet, switched on by environment variables set in Render (no code change needed):
// CF_ANALYTICS_TOKEN = the token Cloudflare Web Analytics gives, GA_ID = a Google Analytics id (G-XXXX).
function analyticsTags(env) {
  const tags = [];
  const cf = (env.CF_ANALYTICS_TOKEN || '').trim();
  if (/^[a-f0-9]{32}$/i.test(cf)) {
    tags.push(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${cf}"}'></script>`);
  }
  const ga = (env.GA_ID || '').trim();
  if (/^G-[A-Z0-9]{4,20}$/.test(ga)) {
    tags.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');</script>`);
  }
  return tags.join('\n');
}

// In-memory counters. They reset when the server restarts (the free Render plan sleeps when idle).
function createStats() {
  const days = []; // newest first, at most 7
  const today = () => {
    const key = new Date().toISOString().slice(0, 10);
    if (!days.length || days[0].day !== key) {
      days.unshift({ day: key, salt: Math.random().toString(36).slice(2), visitors: new Set(), views: 0, games: 0, peak: 0 });
      days.length = Math.min(days.length, 7);
    }
    return days[0];
  };
  return {
    view(ip) {
      const d = today();
      d.views += 1;
      // Only a salted, shortened hash is kept: enough to count distinct visitors, not to identify anyone.
      if (d.visitors.size < 200000) d.visitors.add(createHash('sha256').update(d.salt + ip).digest('base64').slice(0, 12));
    },
    game() { today().games += 1; },
    online(n) { const d = today(); if (n > d.peak) d.peak = n; },
    days() { today(); return days.map((d) => ({ day: d.day, visitors: d.visitors.size, views: d.views, games: d.games, peak: d.peak })); },
  };
}

function statsPage(online, since, days, seenAs) {
  const rows = days.map((d) => `<tr><td>${esc(d.day)}</td><td>${d.visitors}</td><td>${d.views}</td><td>${d.games}</td><td>${d.peak}</td></tr>`).join('');
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>إحصائيات ذيبان</title><style>body{font:16px system-ui;background:#0A1128;color:#eee;margin:0;padding:24px}h1{color:#F4B942}.big{font-size:56px;color:#2FD1C0;margin:0}
table{border-collapse:collapse;width:100%;max-width:640px;margin-top:16px}td,th{border:1px solid #2B3C73;padding:8px;text-align:center}th{background:#111B3D}.muted{color:#9aa}</style></head><body>
<h1>إحصائيات ذيبان</h1><p class="muted">متصل الحين</p><p class="big">${online}</p>
<table><tr><th>اليوم (UTC)</th><th>زوار</th><th>مرات فتح الصفحة</th><th>ألعاب بدأت</th><th>أعلى عدد متصل</th></tr>${rows}</table>
<p class="muted">الأرقام تبدأ من الصفر كل ما يعيد السيرفر تشغيله. آخر تشغيل: ${esc(since)} (UTC)</p>
<p class="muted">عنوانك كما يشوفه السيرفر: ${esc(seenAs)}</p></body></html>`;
}
const validName = (n) => n === '' || (typeof n === 'string' && ROOM_RE.test(n));

function applyPatch(cur, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return null;
  const keys = Object.keys(patch);
  if (keys.length === 0 || keys.length > MAX_KEYS) return null;
  const next = { ...cur };
  for (const k of keys) {
    if (k.length > 16) return null;
    if (patch[k] === null) delete next[k];
    else next[k] = patch[k];
  }
  let size;
  try { size = byteLen(next); } catch { return null; }
  if (size > MAX_PRESENCE_BYTES) return null;
  return JSON.parse(JSON.stringify(next));
}

export function startServer({ port = 3000, publicDir, env = process.env } = {}) {
  const stats = createStats();
  const since = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const statsKey = (env.STATS_KEY || '').trim();
  const analytics = analyticsTags(env);
  let io = null;
  const dir = publicDir || join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
  const server = http.createServer((req, res) => {
    const path = (req.url || '/').split('?')[0];
    if (path === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
    if (path === '/stats') {
      const given = Buffer.from(new URL(req.url, 'http://x').searchParams.get('key') || '');
      const want = Buffer.from(statsKey);
      if (!statsKey || given.length !== want.length || !timingSafeEqual(given, want)) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(statsPage(io ? io.of('/').sockets.size : 0, since, stats.days(), clientIp(req.headers, req.socket.remoteAddress)));
      return;
    }
    // /r/CODE is an invite link: the same page, with a preview naming the room and its host.
    const invite = /^\/r\/([A-Za-z0-9]{4})\/?$/.exec(path);
    const file = path === '/' || invite ? 'index.html' : path.slice(1);
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || !existsSync(join(dir, file))) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    if (file === 'index.html') {
      const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
      const origin = `${proto}://${req.headers['x-forwarded-host'] || req.headers.host || 'localhost'}`.replace(/[^a-zA-Z0-9:/.\-_]/g, '');
      const preview = invite ? invitePreview(invite[1].toUpperCase()) : null;
      const packed = page(origin, preview);
      stats.view(clientIp(req.headers, req.socket.remoteAddress));
      sendPacked(req, res, packed, TYPES['.html'], 'no-cache');
      return;
    }
    let packed = statics.get(file);
    if (!packed) { packed = packBody(readFileSync(join(dir, file))); statics.set(file, packed); }
    sendPacked(req, res, packed, TYPES[extname(file)] || 'application/octet-stream', 'public, max-age=86400');
  });

  // The page differs only by site address and invite preview, so each variant is built once.
  const template = existsSync(join(dir, 'index.html')) ? readFileSync(join(dir, 'index.html'), 'utf8') : '';
  const statics = new Map();
  const pages = new Map();
  function page(origin, preview) {
    const key = `${origin}|${preview ? preview.title : ''}`;
    let packed = pages.get(key);
    if (!packed) {
      let html = template.replaceAll('__ORIGIN__', origin).replace('<!--ANALYTICS-->', () => analytics);
      if (preview) {
        html = html
          .replace(/(<meta property="og:title" content=")[^"]*(")/, (_, a, b) => a + esc(preview.title) + b)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, (_, a, b) => a + esc(`${origin}/r/${preview.code}`) + b);
      }
      packed = packBody(Buffer.from(html));
      if (pages.size > 300) pages.clear();
      pages.set(key, packed);
    }
    return packed;
  }
  function invitePreview(code) {
    const name = `dh-${code.toLowerCase()}`;
    const members = rooms.get(name);
    const host = members && owners.get(name) ? members.get(owners.get(name)) : null;
    const nick = host && host.p && typeof host.p.nick === 'string' ? host.p.nick.slice(0, 16).replace(/[\u0000-\u001f]/g, '') : '';
    return { code, title: nick && !isOffensive(nick) ? `${nick} يتحداك في ذيبان 🐺 الغرفة ${code}` : `دعوة إلى ذيبان 🐺 الغرفة ${code}` };
  }

  io = new Server(server, {
    maxHttpBufferSize: 16 * 1024, pingInterval: 10000, pingTimeout: 10000,
    // Game states are a few KB of repetitive JSON: compressing messages saves about three quarters.
    perMessageDeflate: { threshold: 512 },
  });
  const rooms = new Map(); // name -> Map(id -> presence)
  const perIp = new Map(); // ip -> open sockets
  const isEmpty = (p) => !p || Object.keys(p).length === 0;
  const roomPhase = new Map(); // room name -> last game phase the host published (to count games)
  // Who may run each game room. The host's browser runs the game, so only the owner's `host` and
  // `st` (game state) keys are relayed: a guest can no longer claim to be host or fake the state.
  // The owner is the room's first member; when the owner leaves, the next owner is the member the
  // clients themselves pick (lowest id among seated players), so server and clients agree.
  const owners = new Map(); // room name -> socket id, or null while the room waits for a new host
  const OWNER_KEYS = ['host', 'st'];
  const ownsRoom = (id, code) => typeof code === 'string' && owners.get(`dh-${code.toLowerCase()}`) === id;
  const mayClaim = (name, id, members, patch) => {
    if (owners.get(name) === id) return true;
    if (owners.get(name) !== null) return false;
    const seated = [...members].filter(([pid, pr]) => (pid === id ? (patch.p ?? pr.p) : pr.p)).map(([pid]) => pid).sort();
    return seated[0] === id;
  };

  // "Online now": everyone connected, sent to all only when the number changes.
  let lastOnline = -1;
  const onlineTimer = setInterval(() => {
    const n = io.of('/').sockets.size;
    stats.online(n);
    if (n !== lastOnline) { lastOnline = n; io.emit('online', n); }
  }, 5000);
  onlineTimer.unref?.();

  io.use((socket, next) => {
    const ip = clientIp(socket.handshake.headers, socket.handshake.address);
    const n = perIp.get(ip) || 0;
    if (n >= MAX_SOCKETS_PER_IP) return next(new Error('too-many-connections'));
    perIp.set(ip, n + 1);
    socket.data.ip = ip;
    next();
  });

  io.on('connection', (socket) => {
    const joined = new Set();
    socket.emit('online', io.of('/').sockets.size);
    let tokens = 120;
    const refill = setInterval(() => { tokens = Math.min(120, tokens + 40); }, 1000);
    const allowed = () => (tokens-- > 0);

    socket.on('join', (name, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      if (!allowed() || !validName(name)) return reply({ error: 'bad-room' });
      if (!joined.has(name) && joined.size >= MAX_ROOMS_PER_SOCKET) return reply({ error: 'too-many-rooms' });
      const members = rooms.get(name) || new Map();
      const cap = name === '' ? MAX_LOBBY_PEERS : MAX_PEERS_PER_ROOM;
      if (!members.has(socket.id) && members.size >= cap) return reply({ error: 'room-full' });
      if (name !== '' && !members.size) owners.set(name, socket.id);
      rooms.set(name, members);
      members.set(socket.id, members.get(socket.id) || {});
      joined.add(name);
      socket.join(`r:${name}`);
      // Peers with no presence yet (most lobby visitors) are not announced: nobody needs them,
      // and announcing every visitor to every visitor grows with the square of the crowd.
      if (!isEmpty(members.get(socket.id))) socket.to(`r:${name}`).emit('pres', { name, peer: socket.id, presence: members.get(socket.id) });
      const peers = {};
      for (const [id, pr] of members) if (id === socket.id || !isEmpty(pr)) peers[id] = pr;
      reply({ me: socket.id, peers });
    });

    socket.on('leave', (name) => {
      if (!joined.has(name)) return;
      leave(name);
    });

    // Lobby adverts are coalesced: at most one change a second; a newer one replaces a waiting one.
    let lobbyPending = null;
    let lobbyTimer = null;
    let lobbyLast = 0;
    const lobbyFlush = () => {
      lobbyTimer = null;
      const patch = lobbyPending;
      lobbyPending = null;
      if (!patch || !joined.has('')) return;
      lobbyLast = Date.now();
      relay('', patch);
    };

    function relay(name, patch) {
      const members = rooms.get(name);
      const next = applyPatch(members.get(socket.id) || {}, patch);
      if (!next) return;
      members.set(socket.id, next);
      const ph = next.st && typeof next.st.phase === 'string' ? next.st.phase : null;
      if (ph && name !== '') {
        if (ph === 'round' && roomPhase.get(name) === 'lobby') stats.game();
        roomPhase.set(name, ph);
      }
      socket.to(`r:${name}`).emit('pres', { name, peer: socket.id, presence: next });
    }

    socket.on('presence', (msg) => {
      if (!allowed() || !msg || !joined.has(msg.name)) return;
      const patch = msg.patch;
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
      if (msg.name === '') {
        // The lobby carries nothing but adverts of rooms this socket really hosts.
        const keys = Object.keys(patch);
        if (keys.length !== 1 || keys[0] !== 'adv') return;
        const adv = patch.adv;
        if (adv !== null) {
          if (!adv || typeof adv !== 'object' || !ownsRoom(socket.id, adv.c)) return;
          try { if (byteLen(adv) > MAX_ADV_BYTES) return; } catch { return; }
        }
        lobbyPending = patch;
        const wait = lobbyLast + LOBBY_MIN_MS - Date.now();
        if (wait <= 0) lobbyFlush();
        else if (!lobbyTimer) lobbyTimer = setTimeout(lobbyFlush, wait);
        return;
      }
      const members = rooms.get(msg.name);
      let clean = patch;
      if (OWNER_KEYS.some((k) => patch[k] != null) && !mayClaim(msg.name, socket.id, members, patch)) {
        clean = { ...patch };
        for (const k of OWNER_KEYS) if (clean[k] != null) delete clean[k];
        if (!Object.keys(clean).length) return;
      } else if (patch.host != null && owners.get(msg.name) === null) {
        owners.set(msg.name, socket.id);
      }
      relay(msg.name, clean);
    });

    function leave(name) {
      joined.delete(name);
      socket.leave(`r:${name}`);
      const members = rooms.get(name);
      const silent = members && isEmpty(members.get(socket.id));
      if (members) {
        members.delete(socket.id);
        if (!members.size) { rooms.delete(name); roomPhase.delete(name); owners.delete(name); }
        else if (owners.get(name) === socket.id) owners.set(name, null);
      }
      if (!silent) io.to(`r:${name}`).emit('left', { name, peer: socket.id });
      // A host that leaves its room also stops advertising it.
      const lobby = rooms.get('');
      const mine = lobby && lobby.get(socket.id);
      if (name !== '' && mine && mine.adv && `dh-${String(mine.adv.c).toLowerCase()}` === name) {
        lobbyPending = null;
        relay('', { adv: null });
      }
    }

    socket.on('disconnect', () => {
      clearInterval(refill);
      clearTimeout(lobbyTimer);
      const n = (perIp.get(socket.data.ip) || 1) - 1;
      if (n > 0) perIp.set(socket.data.ip, n); else perIp.delete(socket.data.ip);
      for (const name of [...joined]) leave(name);
    });
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      resolve({
        port: server.address().port,
        io,
        close: () => new Promise((done) => { clearInterval(onlineTimer); io.close(() => done()); server.closeAllConnections?.(); }),
      });
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT) || 3000;
  startServer({ port }).then((s) => console.log(`Dheeban server listening on :${s.port}`));
}
