import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server/index.js';
import { io } from 'socket.io-client';

const CF = '0123456789abcdef0123456789abcdef';
const connect = (port) => new Promise((ok) => {
  const c = io(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false });
  c.on('connect', () => ok(c));
});
const once = (c, ev) => new Promise((ok) => c.once(ev, ok));
const ack = (c, ...args) => new Promise((ok) => c.emit(...args, ok));

test('analytics tags are injected only for valid ids', async () => {
  const s = await startServer({ port: 0, env: { CF_ANALYTICS_TOKEN: CF, GA_ID: 'G-ABC123' } });
  const html = await (await fetch(`http://localhost:${s.port}/`)).text();
  assert.match(html, /cloudflareinsights\.com\/beacon\.min\.js" data-cf-beacon='\{"token":"0123456789abcdef0123456789abcdef"\}'/);
  assert.match(html, /googletagmanager\.com\/gtag\/js\?id=G-ABC123/);
  assert.doesNotMatch(html, /<!--ANALYTICS-->/);
  await s.close();

  const bad = await startServer({ port: 0, env: { CF_ANALYTICS_TOKEN: '"><script>x</script>', GA_ID: "G-1';alert(1)//" } });
  const html2 = await (await fetch(`http://localhost:${bad.port}/`)).text();
  assert.doesNotMatch(html2, /cloudflareinsights|googletagmanager|alert\(1\)/);
  await bad.close();
});

test('stats page needs the right key and counts visitors, games and online', async () => {
  const s = await startServer({ port: 0, env: { STATS_KEY: 'secret-1' } });
  const base = `http://localhost:${s.port}`;
  assert.equal((await fetch(`${base}/stats`)).status, 404);
  assert.equal((await fetch(`${base}/stats?key=wrong-12`)).status, 404);

  await fetch(`${base}/`, { headers: { 'x-forwarded-for': '1.1.1.1' } });
  await fetch(`${base}/`, { headers: { 'x-forwarded-for': '1.1.1.1' } });
  await fetch(`${base}/`, { headers: { 'x-forwarded-for': '2.2.2.2' } });

  const a = await connect(s.port);
  const online = await once(a, 'online');
  assert.equal(online, 1);
  const b = await connect(s.port);
  await ack(a, 'join', 'dh-abcd');
  await ack(b, 'join', 'dh-abcd');
  a.emit('presence', { name: 'dh-abcd', patch: { st: { phase: 'lobby' } } });
  a.emit('presence', { name: 'dh-abcd', patch: { st: { phase: 'round' } } });
  // a new host taking over a running game must not count it twice
  b.emit('presence', { name: 'dh-abcd', patch: { st: { phase: 'round' } } });
  await new Promise((r) => setTimeout(r, 150));

  const page = await (await fetch(`${base}/stats?key=secret-1`)).text();
  const cells = [...page.matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1]));
  assert.deepEqual(cells.slice(0, 3), [2, 3, 1]); // visitors, page views, games
  assert.match(page, /<p class="big">2<\/p>/);
  a.close(); b.close();
  await s.close();
});

test('stats page is off when no key is set', async () => {
  const s = await startServer({ port: 0, env: {} });
  assert.equal((await fetch(`http://localhost:${s.port}/stats?key=`)).status, 404);
  await s.close();
});

const peersOf = (c) => {
  const seen = new Map();
  c.on('pres', ({ name, peer, presence }) => seen.set(`${name}|${peer}`, presence));
  return (name, peer) => seen.get(`${name}|${peer}`);
};
const settle = () => new Promise((r) => setTimeout(r, 120));

test('only the room owner can publish host and game state', async () => {
  const s = await startServer({ port: 0, env: {} });
  const host = await connect(s.port);
  const guest = await connect(s.port);
  const watcher = await connect(s.port);
  const seen = peersOf(watcher);
  await ack(host, 'join', 'dh-abcd');
  await ack(guest, 'join', 'dh-abcd');
  await ack(watcher, 'join', 'dh-abcd');
  host.emit('presence', { name: 'dh-abcd', patch: { p: { nick: 'h' }, host: 1, st: { phase: 'lobby' } } });
  guest.emit('presence', { name: 'dh-abcd', patch: { p: { nick: 'g' }, host: 1, st: { phase: 'over', fake: true } } });
  await settle();
  assert.deepEqual(seen('dh-abcd', host.id), { p: { nick: 'h' }, host: 1, st: { phase: 'lobby' } });
  assert.deepEqual(seen('dh-abcd', guest.id), { p: { nick: 'g' } }, 'guest claim stripped, nickname kept');

  // when the owner leaves, the lowest-id seated player may take over, and only that one
  host.close();
  await settle();
  const seated = [guest, watcher];
  watcher.emit('presence', { name: 'dh-abcd', patch: { p: { nick: 'w' } } });
  await settle();
  const [low, high] = seated.sort((a, b) => (a.id < b.id ? -1 : 1));
  const lowSeen = peersOf(high === watcher ? watcher : guest);
  const highSeen = peersOf(low === watcher ? watcher : guest);
  high.emit('presence', { name: 'dh-abcd', patch: { host: 1, st: { phase: 'round' } } });
  low.emit('presence', { name: 'dh-abcd', patch: { host: 1, st: { phase: 'round' } } });
  await settle();
  assert.equal(highSeen('dh-abcd', high.id), undefined, 'higher id cannot take over');
  assert.equal(lowSeen('dh-abcd', low.id).host, 1, 'lowest id takes over');
  guest.close(); watcher.close();
  await s.close();
});

test('lobby relays only adverts of rooms the sender hosts, at most once a second', async () => {
  const s = await startServer({ port: 0, env: {} });
  const host = await connect(s.port);
  const liar = await connect(s.port);
  const visitor = await connect(s.port);
  const got = [];
  visitor.on('pres', (m) => got.push(m));
  for (const c of [host, liar, visitor]) await ack(c, 'join', '');
  await ack(host, 'join', 'dh-wxyz');
  liar.emit('presence', { name: '', patch: { adv: { c: 'WXYZ', h: 'fake' } } });
  liar.emit('presence', { name: '', patch: { spam: 'x'.repeat(3000) } });
  liar.emit('presence', { name: '', patch: { adv: { c: 'ZZZZ', h: 'nope' } } });
  for (let i = 1; i <= 5; i++) host.emit('presence', { name: '', patch: { adv: { c: 'WXYZ', h: 'h', n: i } } });
  await settle();
  assert.equal(got.filter((m) => m.peer === liar.id).length, 0, 'nothing from the liar');
  assert.deepEqual(got.map((m) => m.presence.adv.n), [1], 'first advert at once');
  await new Promise((r) => setTimeout(r, 1100));
  assert.deepEqual(got.map((m) => m.presence.adv.n), [1, 5], 'then only the newest');

  // leaving the room withdraws the advert
  host.emit('leave', 'dh-wxyz');
  await settle();
  assert.deepEqual(got.at(-1).presence, {});
  host.close(); liar.close(); visitor.close();
  await s.close();
});

test('the per-IP limit ignores addresses the browser makes up', async () => {
  const s = await startServer({ port: 0, env: {} });
  const open = [];
  let refused = 0;
  for (let i = 0; i < 32; i++) {
    const c = io(`http://localhost:${s.port}`, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { 'x-forwarded-for': `9.9.9.${i}, 5.5.5.5` } });
    await new Promise((r) => { c.on('connect', r); c.on('connect_error', () => { refused++; r(); }); });
    open.push(c);
  }
  assert.equal(refused, 2);
  open.forEach((c) => c.close());
  await s.close();
});

test('pages are served compressed, and repeat visits get 304', async () => {
  const s = await startServer({ port: 0, env: {} });
  const base = `http://localhost:${s.port}`;
  const http = await import('node:http');
  const get = (path, headers = {}) => new Promise((ok) => {
    http.get(`${base}${path}`, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => ok({ status: res.statusCode, headers: res.headers, size: Buffer.concat(chunks).length }));
    });
  });
  const plain = await get('/');
  const br = await get('/', { 'accept-encoding': 'gzip, deflate, br' });
  assert.equal(br.headers['content-encoding'], 'br');
  assert.ok(br.size < plain.size / 2, `${br.size} vs ${plain.size}`);
  const again = await get('/', { 'if-none-match': br.headers.etag });
  assert.equal(again.status, 304);
  assert.equal((await get('/socket.io/socket.io.min.js')).status, 200);
  await s.close();
});

test('an invite link names the room and its host in the preview', async () => {
  const s = await startServer({ port: 0, env: {} });
  const host = await connect(s.port);
  await ack(host, 'join', 'dh-qrst');
  host.emit('presence', { name: 'dh-qrst', patch: { p: { nick: 'فهد' }, host: 1 } });
  await settle();
  const html = await (await fetch(`http://localhost:${s.port}/r/QRST`)).text();
  assert.match(html, /<meta property="og:title" content="فهد يتحداك في ذيبان 🐺 الغرفة QRST">/);
  assert.match(html, /<meta property="og:url" content="http:\/\/localhost:\d+\/r\/QRST">/);
  host.emit('presence', { name: 'dh-qrst', patch: { p: { nick: 'شرموط' } } });
  await settle();
  const html2 = await (await fetch(`http://localhost:${s.port}/r/QRST`)).text();
  assert.match(html2, /og:title" content="دعوة إلى ذيبان 🐺 الغرفة QRST"/);
  host.close();
  await s.close();
});
