import { CATEGORIES } from './content.js';
import {
  createGame, addPlayer, removePlayer, start, submit, tick, nextRound, rematch as engineRematch,
  publicState, configure, restoreGame, MAX_PLAYERS,
} from './engine.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const STATE_BUDGET = 3200; // bytes of JSON; a presence object may not exceed 4 KiB
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

export function makeCode(rng = Math.random) {
  let c = '';
  for (let i = 0; i < 4; i++) c += ALPHABET[Math.floor(rng() * ALPHABET.length) % ALPHABET.length];
  return c;
}

const roomName = (code) => `dh-${code.toLowerCase()}`;
const byPeer = (a, b) => (a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const byteLen = (o) => new TextEncoder().encode(JSON.stringify(o)).length;

function fit(st) {
  if (byteLen(st) <= STATE_BUDGET) return st;
  const trimmed = { ...st, used: st.used.slice(-12) };
  return byteLen(trimmed) <= STATE_BUDGET ? trimmed : { ...trimmed, used: [] };
}

function waitFor(fn, ms) {
  return new Promise((resolve) => {
    const first = fn();
    if (first) return resolve(first);
    const t0 = Date.now();
    const id = setInterval(() => {
      const v = fn();
      if (v || Date.now() - t0 >= ms) { clearInterval(id); resolve(v || null); }
    }, 10);
  });
}

// Host-authoritative game over the Artifact `room` capability (or any object with
// presence / peers / onPeers / join). `room` may be null: the net then reports 'offline'.
export function createNet(room, opts = {}) {
  const now = opts.now || Date.now;
  const rng = opts.rng || Math.random;
  const tickMs = opts.tickMs ?? 250;
  const discoverMs = opts.discoverMs ?? 3000;
  const betweenMs = opts.betweenMs ?? 6000;

  const listeners = new Set();
  let ctx = null;

  const getView = () => ({
    status: !room ? 'offline' : ctx ? ctx.status : 'idle',
    code: ctx ? ctx.code : null,
    me: ctx ? ctx.me : null,
    isHost: !!(ctx && ctx.isHost),
    isPublic: !!(ctx && ctx.isPublic),
    state: ctx ? ctx.state : null,
  });
  const emit = () => { const v = getView(); for (const fn of [...listeners]) fn(v); };

  function newCtx(code, nroom, isPublic = false) {
    return {
      code, nroom, isPublic, status: 'connecting', me: null, isHost: false, game: null,
      state: null, hadHost: false, seen: new Map(), myN: 0, timer: null, unsub: null,
      lastSeq: -1, lastAdv: '', betweenAt: null,
    };
  }

  const selfPeer = (nroom) => nroom.peers().find((p) => p.isMe && p.sameTab);
  const playersOf = (peers) => peers.filter((p) => p.kind === 'viewer' && p.presence && p.presence.p);

  function advertise() {
    if (!ctx.isHost || !ctx.isPublic) return;
    const g = ctx.game;
    const host = g.players.find((p) => p.id === ctx.me);
    const adv = { c: ctx.code, h: host ? host.nick : '', n: g.players.length, m: MAX_PLAYERS, s: g.phase };
    const key = JSON.stringify(adv);
    if (key !== ctx.lastAdv) { ctx.lastAdv = key; room.presence({ adv }); }
  }

  function publish() {
    const g = ctx.game;
    if (g.seq !== ctx.lastSeq) {
      ctx.lastSeq = g.seq;
      const st = fit({ ...publicState(g), pub: ctx.isPublic });
      ctx.state = st;
      Promise.resolve(ctx.nroom.presence({ st })).catch(() => {});
      advertise();
      emit();
    } else {
      advertise();
    }
  }

  function hostSync(players) {
    const g = ctx.game;
    const t = now();
    const present = new Set(players.map((p) => p.peer));
    for (const p of players) {
      try {
        if (!g.players.some((x) => x.id === p.peer)) {
          addPlayer(g, { id: p.peer, nick: str(p.presence.p.nick, 40), avatar: str(p.presence.p.avatar, 8) });
        }
      } catch { /* one bad peer must not block the others */ }
    }
    for (const gp of [...g.players]) if (!present.has(gp.id)) removePlayer(g, gp.id, t);
    for (const p of players) {
      try {
        const a = p.presence.a;
        if (a && typeof a.n === 'number' && a.n > (ctx.seen.get(p.peer) || 0)) {
          ctx.seen.set(p.peer, a.n);
          if (p.peer !== ctx.me) submit(g, p.peer, str(a.t, 60), t);
        }
      } catch { /* ignore */ }
    }
    publish();
  }

  function pump() {
    if (!ctx || !ctx.isHost) return;
    const g = ctx.game;
    const t = now();
    tick(g, t);
    if (g.phase === 'between') {
      if (ctx.betweenAt == null) ctx.betweenAt = t;
      else if (t - ctx.betweenAt >= betweenMs) { nextRound(g, t); ctx.betweenAt = null; }
    } else {
      ctx.betweenAt = null;
    }
    publish();
  }

  function becomeHost(game, players) {
    ctx.game = game;
    ctx.isHost = true;
    ctx.status = 'in';
    ctx.seen = new Map(players.map((p) => [p.peer, p.presence.a ? p.presence.a.n : 0]));
    ctx.betweenAt = null;
    ctx.lastSeq = -1;
    if (tickMs > 0) ctx.timer = setInterval(pump, tickMs);
    ctx.nroom.presence({ host: 1 });
  }

  function stepDown() {
    ctx.isHost = false;
    if (ctx.timer) clearInterval(ctx.timer);
    ctx.timer = null;
    ctx.game = null;
    ctx.nroom.presence({ host: null, st: null });
    if (ctx.isPublic) room.presence({ adv: null });
  }

  function reconcile() {
    if (!ctx || !ctx.nroom) return;
    const peers = ctx.nroom.peers();
    const self = peers.find((p) => p.isMe && p.sameTab);
    if (self) ctx.me = self.peer;
    const players = playersOf(peers);
    const hosts = players.filter((p) => p.presence.host === 1).sort(byPeer);

    if (ctx.isHost) {
      if (hosts.length && hosts[0].peer !== ctx.me) { stepDown(); emit(); return; }
      hostSync(players);
      return;
    }
    if (hosts.length) {
      ctx.hadHost = true;
      ctx.status = 'in';
      if (hosts[0].presence.st) ctx.state = hosts[0].presence.st;
      emit();
      return;
    }
    if (ctx.hadHost && ctx.me && players.length) {
      const first = players.map((p) => p.peer).sort()[0];
      if (first === ctx.me) {
        ctx.isPublic = !!(ctx.state && ctx.state.pub);
        const g = ctx.state ? restoreGame(ctx.state, rng, CATEGORIES, now()) : createGame({}, rng);
        becomeHost(g, players);
        hostSync(players);
      } else {
        ctx.status = 'migrating';
        emit();
      }
    }
  }

  async function teardown() {
    if (!ctx) return;
    const c = ctx;
    ctx = null;
    if (c.timer) clearInterval(c.timer);
    if (c.unsub) c.unsub();
    if (c.isHost && c.isPublic) await room.presence({ adv: null });
    await c.nroom.leave();
  }

  async function leave() {
    await teardown();
    emit();
  }

  async function createRoom(settings, profile, o = {}) {
    if (!room) return { ok: false, reason: 'offline' };
    await teardown();
    const code = makeCode(rng);
    const nroom = await room.join(roomName(code));
    ctx = newCtx(code, nroom, !!o.isPublic);
    const mine = ctx;
    mine.unsub = nroom.onPeers(reconcile);
    const self = await waitFor(() => selfPeer(nroom), 3000);
    if (!self || ctx !== mine) return { ok: false, reason: 'offline' };
    mine.me = self.peer;
    const g = createGame(settings, rng);
    addPlayer(g, { id: mine.me, nick: profile.nick, avatar: profile.avatar });
    await nroom.presence({ p: { nick: profile.nick, avatar: profile.avatar } });
    becomeHost(g, []);
    publish();
    return { ok: true, code };
  }

  async function joinRoom(rawCode, profile) {
    if (!room) return { ok: false, reason: 'offline' };
    const code = String(rawCode || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) return { ok: false, reason: 'bad-code' };
    await teardown();
    const nroom = await room.join(roomName(code));
    ctx = newCtx(code, nroom);
    const mine = ctx;
    mine.unsub = nroom.onPeers(reconcile);
    await nroom.presence({ p: { nick: profile.nick, avatar: profile.avatar } });
    const hostFound = await waitFor(
      () => playersOf(nroom.peers()).find((p) => p.presence.host === 1 && p.presence.st),
      discoverMs,
    );
    if (!hostFound || ctx !== mine) {
      if (ctx === mine) await teardown();
      emit();
      return { ok: false, reason: 'no-room' };
    }
    mine.me = (selfPeer(nroom) || {}).peer;
    reconcile();
    const seated = await waitFor(
      () => mine.state && mine.state.players.some((p) => p.id === mine.me),
      1500,
    );
    if (!seated) {
      if (ctx === mine) await teardown();
      emit();
      return { ok: false, reason: 'full' };
    }
    return { ok: true, code };
  }

  function sendAnswer(text) {
    if (!ctx || !ctx.me) return;
    const t = String(text ?? '').slice(0, 60);
    if (ctx.isHost) {
      submit(ctx.game, ctx.me, t, now());
      publish();
    } else {
      ctx.myN += 1;
      ctx.nroom.presence({ a: { n: ctx.myN, t } });
    }
  }

  const hostOnly = (fn) => {
    if (!ctx || !ctx.isHost) return false;
    const ok = fn(ctx.game, now());
    publish();
    return ok !== false;
  };

  function listPublic() {
    if (!room) return [];
    const seen = new Map();
    for (const p of room.peers()) {
      const a = p.presence && p.presence.adv;
      if (a && typeof a.c === 'string' && /^[A-Z0-9]{4}$/.test(a.c) && !seen.has(a.c)) {
        const num = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(99, Math.round(v))) : d);
        seen.set(a.c, { code: a.c, host: str(a.h, 40), count: num(a.n, 0), max: num(a.m, 10), phase: a.s === 'lobby' ? 'lobby' : 'round' });
      }
    }
    return [...seen.values()];
  }

  return {
    getView,
    onState(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onPublic(fn) { return room ? room.onPeers(() => fn(listPublic())) : () => {}; },
    listPublic,
    createRoom,
    joinRoom,
    leave,
    sendAnswer,
    startGame: () => hostOnly((g, t) => start(g, t)),
    setSettings: (s) => hostOnly((g) => configure(g, s)),
    rematch: () => hostOnly((g) => { if (g.phase === 'over') engineRematch(g); else return false; }),
    pump,
  };
}
