// Dheeban relay server: serves the game page and relays "presence" between the
// players of a room over Socket.io. It holds no game logic; the host's browser does.
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const ROOM_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const MAX_PRESENCE_BYTES = 4096;
const MAX_KEYS = 8;
const MAX_ROOMS_PER_SOCKET = 4;
const MAX_PEERS_PER_ROOM = 200;
const MAX_LOBBY_PEERS = 20000; // the shared lobby ('') holds every visitor on the home page
const MAX_SOCKETS_PER_IP = 30;
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const byteLen = (o) => Buffer.byteLength(JSON.stringify(o));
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

export function startServer({ port = 3000, publicDir } = {}) {
  const dir = publicDir || join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
  const server = http.createServer((req, res) => {
    const path = (req.url || '/').split('?')[0];
    if (path === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || !existsSync(join(dir, file))) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    let body = readFileSync(join(dir, file));
    if (file === 'index.html') {
      const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
      const origin = `${proto}://${req.headers['x-forwarded-host'] || req.headers.host || 'localhost'}`;
      body = Buffer.from(body.toString('utf8').replaceAll('__ORIGIN__', origin.replace(/[^a-zA-Z0-9:/.\-_]/g, '')));
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': file === 'index.html' ? 'no-cache' : 'public, max-age=86400' });
    res.end(body);
  });
  const io = new Server(server, { maxHttpBufferSize: 16 * 1024, pingInterval: 10000, pingTimeout: 10000 });
  const rooms = new Map(); // name -> Map(id -> presence)
  const perIp = new Map(); // ip -> open sockets
  const isEmpty = (p) => !p || Object.keys(p).length === 0;

  io.use((socket, next) => {
    const fwd = socket.handshake.headers['x-forwarded-for'];
    const ip = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || socket.handshake.address || '?';
    const n = perIp.get(ip) || 0;
    if (n >= MAX_SOCKETS_PER_IP) return next(new Error('too-many-connections'));
    perIp.set(ip, n + 1);
    socket.data.ip = ip;
    next();
  });

  io.on('connection', (socket) => {
    const joined = new Set();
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

    socket.on('presence', (msg) => {
      if (!allowed() || !msg || !joined.has(msg.name)) return;
      const members = rooms.get(msg.name);
      const next = applyPatch(members.get(socket.id) || {}, msg.patch);
      if (!next) return;
      members.set(socket.id, next);
      socket.to(`r:${msg.name}`).emit('pres', { name: msg.name, peer: socket.id, presence: next });
    });

    function leave(name) {
      joined.delete(name);
      socket.leave(`r:${name}`);
      const members = rooms.get(name);
      const silent = members && isEmpty(members.get(socket.id));
      if (members) {
        members.delete(socket.id);
        if (!members.size) rooms.delete(name);
      }
      if (!silent) io.to(`r:${name}`).emit('left', { name, peer: socket.id });
    }

    socket.on('disconnect', () => {
      clearInterval(refill);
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
        close: () => new Promise((done) => { io.close(() => done()); server.closeAllConnections?.(); }),
      });
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT) || 3000;
  startServer({ port }).then((s) => console.log(`Dheeban server listening on :${s.port}`));
}
