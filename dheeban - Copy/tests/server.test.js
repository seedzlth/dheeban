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
