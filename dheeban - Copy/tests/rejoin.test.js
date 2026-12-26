// Full path through the real relay server: two players start a game, one drops out and
// comes back on a new connection with the same tab id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { startServer } from '../server/index.js';
import { connectRoom } from '../src/socket-room.js';
import { createNet } from '../src/net.js';
import { AWAY_GRACE_MS } from '../src/engine.js';
import { CATEGORIES } from '../src/content.js';

const wait = (fn, ms = 4000) => new Promise((resolve, reject) => {
  const t0 = Date.now();
  const id = setInterval(() => {
    let v;
    try { v = fn(); } catch { v = null; }
    if (v) { clearInterval(id); resolve(v); } else if (Date.now() - t0 > ms) { clearInterval(id); reject(new Error('timed out')); }
  }, 20);
});

async function client(port, clock) {
  const room = await connectRoom(io, { url: `http://localhost:${port}`, transports: ['websocket'], forceNew: true, reconnection: false, onReconnect: () => {} });
  const net = createNet(room, { tickMs: 50, discoverMs: 1500, now: clock });
  return { room, net };
}

test('a player who drops out mid-game gets the same seat back', async () => {
  const s = await startServer({ port: 0, env: {} });
  let offset = 0;
  const clock = () => Date.now() + offset;
  const host = await client(s.port, clock);
  const created = await host.net.createRoom({}, { nick: 'هوست', avatar: '🐺', pid: 'host-tab-0001' });
  assert.ok(created.ok);
  const guestProfile = { nick: 'ضيف', avatar: '🦊', pid: 'guest-tab-0001' };
  let guest = await client(s.port, clock);
  assert.ok((await guest.net.joinRoom(created.code, guestProfile)).ok);
  assert.ok(host.net.startGame());
  const before = await wait(() => {
    const st = guest.net.getView().state;
    return st && st.phase === 'round' && st.players.length === 2 && st;
  });
  const oldId = guest.net.getView().me;
  const lives = before.players.find((p) => p.id === oldId).lives;

  // the guest's connection drops: still seated, marked away, game goes on
  guest.room.close();
  const awaySt = await wait(() => {
    const st = host.net.getView().state;
    const p = st && st.players.find((x) => x.id === oldId);
    return p && p.away && st;
  });
  assert.equal(awaySt.phase, 'round');
  assert.notEqual(awaySt.turn, oldId, 'the wolf skips a player who is away');

  // back on a new connection with the same tab id: same seat, same hearts
  guest = await client(s.port, clock);
  assert.ok((await guest.net.joinRoom(created.code, guestProfile)).ok);
  const back = await wait(() => {
    const st = host.net.getView().state;
    const me = guest.net.getView().me;
    const p = st && st.players.find((x) => x.id === me);
    return p && !p.away && st;
  });
  assert.equal(back.players.length, 2, 'no duplicate seat');
  const seat = back.players.find((p) => p.id === guest.net.getView().me);
  assert.equal(seat.lives, lives);
  assert.equal(seat.spectator, false);

  // someone else with a made-up tab id cannot take an empty seat
  guest.room.close();
  await wait(() => host.net.getView().state.players.some((p) => p.away));
  const intruder = await client(s.port, clock);
  assert.ok((await intruder.net.joinRoom(created.code, { nick: 'دخيل', avatar: '🐍', pid: 'other-tab-0009' })).ok);
  const st2 = await wait(() => { const st = host.net.getView().state; return st.players.length === 3 && st; });
  assert.equal(st2.players.find((p) => p.nick === 'دخيل').spectator, true);

  // after the grace period an absent player is removed and, with one left, the game ends
  intruder.room.close();
  offset += AWAY_GRACE_MS + 1000;
  const over = await wait(() => { const st = host.net.getView().state; return st.phase === 'over' && st; }, 6000);
  assert.equal(over.result.winnerId, host.net.getView().me);

  await host.net.leave();
  host.room.close();
  await s.close();
});

test('if the host drops out mid-game, another player takes over and the host gets the seat back', async () => {
  const s = await startServer({ port: 0, env: {} });
  const clock = () => Date.now();
  const hostProfile = { nick: 'هوست', avatar: '🐺', pid: 'host-tab-0002' };
  let host = await client(s.port, clock);
  const created = await host.net.createRoom({}, hostProfile);
  const a = await client(s.port, clock);
  const b = await client(s.port, clock);
  assert.ok((await a.net.joinRoom(created.code, { nick: 'أ', avatar: '🦊', pid: 'a-tab-00000002' })).ok);
  assert.ok((await b.net.joinRoom(created.code, { nick: 'ب', avatar: '🐍', pid: 'b-tab-00000002' })).ok);
  assert.ok(host.net.startGame());
  await wait(() => a.net.getView().state.phase === 'round' && b.net.getView().state.phase === 'round');
  const oldHostId = host.net.getView().me;

  await host.net.leave();
  host.room.close();
  // exactly one of the others becomes host, and both see the host as away, not gone
  const newHost = await wait(() => [a, b].filter((c) => c.net.getView().isHost).length === 1 && [a, b].find((c) => c.net.getView().isHost));
  const other = newHost === a ? b : a;
  await wait(() => {
    const st = other.net.getView().state;
    const p = st && st.players.find((x) => x.id === oldHostId);
    return st.phase === 'round' && p && p.away;
  });

  host = await client(s.port, clock);
  assert.ok((await host.net.joinRoom(created.code, hostProfile)).ok);
  const st = await wait(() => {
    const v = other.net.getView().state;
    const me = host.net.getView().me;
    return v.players.length === 3 && v.players.some((p) => p.id === me && !p.away && !p.spectator) && v;
  });
  assert.equal(st.phase, 'round');
  assert.equal(host.net.getView().isHost, false, 'comes back as a player; the new host keeps running the game');

  await newHost.net.leave();
  for (const c of [host, a, b]) c.room.close();
  await s.close();
});

test('a new room does not start with a question this browser already asked', async () => {
  const s = await startServer({ port: 0, env: {} });
  let saved = [];
  const memory = { load: () => saved.slice(), save: (ids) => { saved = ids; } };
  const asked = [];
  for (const i of [1, 2, 3]) {
    const room = await connectRoom(io, { url: `http://localhost:${s.port}`, transports: ['websocket'], forceNew: true, reconnection: false, onReconnect: () => {} });
    const host = { room, net: createNet(room, { tickMs: 50, discoverMs: 1500, memory, rng: () => 0 }) };
    const created = await host.net.createRoom({}, { nick: 'هوست', avatar: 'rai', pid: `memo-host-000${i}` });
    const guest = await client(s.port, () => Date.now());
    assert.ok((await guest.net.joinRoom(created.code, { nick: 'ضيف', avatar: 'rai', pid: `memo-guest-000${i}` })).ok);
    assert.ok(host.net.startGame());
    const st = await wait(() => { const x = host.net.getView().state; return x.round && x; });
    asked.push(st.round.prompt);
    for (const c of [guest, host]) { await c.net.leave(); c.room.close(); }
  }
  assert.equal(new Set(asked).size, 3, asked.join(' | '));
  await s.close();
});

test('when the host leaves, the next host does not repeat the questions already asked', async (t) => {
  const s = await startServer({ port: 0, env: {} });
  let offset = 0;
  const clock = () => Date.now() + offset;
  const players = [];
  t.after(async () => {
    for (const c of players) { await c.net.leave(); c.room.close(); }
    await s.close();
  });
  for (const i of [1, 2, 3]) {
    const room = await connectRoom(io, { url: `http://localhost:${s.port}`, transports: ['websocket'], forceNew: true, reconnection: false, onReconnect: () => {} });
    players.push({ room, net: createNet(room, { tickMs: 50, discoverMs: 1500, now: clock, rng: () => 0 }) });
  }
  const [host, ...guests] = players;
  const created = await host.net.createRoom({ lives: 9, maxLives: 9 }, { nick: 'هوست', avatar: 'rai', pid: 'asked-host-0001' });
  for (const [i, g] of guests.entries()) {
    assert.ok((await g.net.joinRoom(created.code, { nick: `ضيف${i}`, avatar: 'rai', pid: `asked-guest-000${i}` })).ok);
  }
  assert.ok(host.net.startGame());
  const round = (c) => c.net.getView().state.round;
  const asked = [round(host).prompt];
  // let the wolf howl, and note the question that follows
  const howl = async (c) => {
    const pno = round(c).pno;
    offset += 30000;
    await wait(() => round(c).pno > pno);
    asked.push(round(c).prompt);
  };
  for (let i = 0; i < 4; i++) await howl(host);
  await wait(() => guests.every((g) => round(g) && round(g).prompt === asked[4]));

  await host.net.leave();
  host.room.close();
  const next = await wait(() => guests.find((g) => g.net.getView().isHost));
  for (let i = 0; i < 5; i++) await howl(next);
  assert.equal(new Set(asked).size, 10, asked.join(' | '));
});

test('a kicked player is told, and cannot come back to the room', async () => {
  const s = await startServer({ port: 0, env: {} });
  const clock = () => Date.now();
  const host = await client(s.port, clock);
  const created = await host.net.createRoom({}, { nick: 'هوست', avatar: '🐺', pid: 'host-tab-0003' });
  const pest = { nick: 'مزعج', avatar: '🐍', pid: 'pest-tab-00003' };
  let guest = await client(s.port, clock);
  assert.ok((await guest.net.joinRoom(created.code, pest)).ok);
  await wait(() => host.net.getView().state.players.length === 2);
  assert.ok(host.net.kick(guest.net.getView().me));
  await wait(() => guest.net.getView().code === null);
  assert.equal(guest.net.takeNotice(), 'kicked');
  assert.equal(host.net.getView().state.players.length, 1);

  guest.room.close();
  guest = await client(s.port, clock);
  const again = await guest.net.joinRoom(created.code, pest);
  assert.deepEqual(again, { ok: false, reason: 'kicked' });

  await host.net.leave();
  host.room.close(); guest.room.close();
  await s.close();
});

test("a knocked-out guest's category pick reaches the host", async () => {
  const s = await startServer({ port: 0, env: {} });
  let offset = 0;
  const clock = () => Date.now() + offset;
  const host = await client(s.port, clock);
  const created = await host.net.createRoom({ lives: 1 }, { nick: 'هوست', avatar: '🐺', pid: 'host-tab-0003' });
  const guests = [];
  for (const i of [1, 2]) {
    const g = await client(s.port, clock);
    assert.ok((await g.net.joinRoom(created.code, { nick: `ضيف${i}`, avatar: '🦊', pid: `guest-tab-000${i}x` })).ok);
    guests.push(g);
  }
  assert.ok(host.net.startGame());
  // the host holds the wolf first; let it howl so the host is out and a guest can be next
  offset += 120000;
  const st = await wait(() => { const x = guests[0].net.getView().state; return x && x.players.some((p) => !p.alive) && x; });
  offset += 120000; // second howl: one guest is out, the game is over with one left
  await wait(() => host.net.getView().state.phase === 'over');
  host.net.rematch();
  assert.ok(host.net.startGame());
  offset += 120000;
  const dead = await wait(() => host.net.getView().state.players.find((p) => !p.alive && p.id !== host.net.getView().me && !p.spectator));
  const outGuest = guests.find((g) => g.net.getView().me === dead.id);
  await wait(() => outGuest.net.getView().state.players.find((p) => p.id === dead.id && !p.alive));
  outGuest.net.sendVote('animals');
  await wait(() => host.net.getView().state.votes[dead.id] === 'animals');
  assert.ok(st);
  for (const c of [...guests, host]) { await c.net.leave(); c.room.close(); }
  await s.close();
});

test('a guest who leaves and rejoins on the same connection is not stuck away, and their answers count', async () => {
  const s = await startServer({ port: 0, env: {} });
  let offset = 0;
  const clock = () => Date.now() + offset;
  const host = await client(s.port, clock);
  const created = await host.net.createRoom({}, { nick: 'هوست', avatar: 'rai', pid: 'host-tab-0004' });
  const profile = { nick: 'ضيف', avatar: 'jadda', pid: 'guest-tab-0004' };
  const guest = await client(s.port, clock);
  assert.ok((await guest.net.joinRoom(created.code, profile)).ok);
  const third = await client(s.port, clock);
  assert.ok((await third.net.joinRoom(created.code, { nick: 'ثالث', avatar: 'rai', pid: 'third-tab-0004' })).ok);
  assert.ok(host.net.startGame());
  await wait(() => guest.net.getView().state.phase === 'round');
  offset += 10000; // past the countdown
  // an answer before leaving, so the host has already counted this player's answers
  guest.net.sendAnswer('قبل الخروج');
  await new Promise((r) => setTimeout(r, 200));

  await guest.net.leave();
  const me = () => host.net.getView().state.players.find((p) => p.nick === 'ضيف');
  await wait(() => me().away);
  assert.ok((await guest.net.joinRoom(created.code, profile)).ok);
  await wait(() => !me().away);

  host.net.sendAnswer(P().entries[0].names[0]); // host holds first; pass the wolf to the guest
  await wait(() => host.net.getView().state.turn === me().id);
  offset += 10000;
  guest.net.sendAnswer(P().entries[1].names[0]);
  await wait(() => host.net.getView().state.turn !== me().id, 3000);

  function P() {
    const text = host.net.getView().state.round.prompt;
    return CATEGORIES.flatMap((c) => c.prompts).find((p) => p.text === text);
  }
  for (const c of [guest, third, host]) { await c.net.leave(); c.room.close(); }
  await s.close();
});
