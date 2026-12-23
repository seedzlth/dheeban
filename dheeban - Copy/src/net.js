import { CATEGORIES } from './content.js';
import {
  createGame, addPlayer, removePlayer, start, submit, tick, nextRound, rematch as engineRematch,
  publicState, configure, vote, restoreGame, setAway, rekey, kick, refuse, MAX_PLAYERS, AWAY_GRACE_MS,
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

// Each browser tab keeps a private random id across reloads (profile.pid). Only a short hash of
// it is published, so a player who drops out can be recognised when they come back without
// letting others read the id and take their seat.
export function seatTag(pid) {
  if (typeof pid !== 'string' || pid.length < 8) return '';
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < pid.length; i++) {
    const c = pid.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619) >>> 0;
    b = Math.imul(b ^ c, 2246822519) >>> 0;
  }
  return (a.toString(36) + b.toString(36)).slice(0, 12);
}
const presenceOf = (profile) => ({ nick: profile.nick, avatar: profile.avatar, pid: typeof profile.pid === 'string' ? profile.pid.slice(0, 40) : '' });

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
  // Questions this browser has already asked, so a new room does not start over with them.
  const memory = opts.memory || { load: () => [], save: () => {} };

  const listeners = new Set();
  let ctx = null;
  let notice = null; // why we left a room without asking ('kicked'), shown once

  const getView = () => ({
    status: !room ? 'offline' : ctx ? ctx.status : 'idle',
    code: ctx ? ctx.code : null,
    me: ctx ? ctx.me : null,
    isHost: !!(ctx && ctx.isHost),
    isPublic: !!(ctx && ctx.isPublic),
    state: ctx ? ctx.state : null,
    notice,
  });
  const takeNotice = () => { const n = notice; notice = null; return n; };
  const emit = () => { const v = getView(); for (const fn of [...listeners]) fn(v); };

  function newCtx(code, nroom, isPublic = false) {
    return {
      code, nroom, isPublic, status: 'connecting', me: null, isHost: false, game: null,
      state: null, hadHost: false, seen: new Map(), myN: now(), timer: null, unsub: null,
      lastSeq: -1, lastAdv: '', myC: now(), seenVote: new Map(), betweenAt: null, awaySince: new Map(),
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
      memory.save(g.usedPromptIds.slice(-500));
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
        const seated = g.players.find((x) => x.id === p.peer);
        if (seated && seated.away) {
          // Same connection, back again (left the room or switched apps, then returned).
          ctx.awaySince.delete(p.peer);
          setAway(g, p.peer, false, t);
        }
        if (!seated) {
          const tag = seatTag(p.presence.p.pid);
          if (g.kicked.includes(p.peer) || (tag && g.banned.includes(tag))) {
            if (!g.kicked.includes(p.peer)) refuse(g, p.peer, tag);
            continue;
          }
          const back = tag && g.players.find((x) => x.tag === tag && !present.has(x.id));
          if (back) {
            ctx.awaySince.delete(back.id);
            rekey(g, back.id, p.peer, t);
          } else {
            addPlayer(g, { id: p.peer, nick: str(p.presence.p.nick, 40), avatar: str(p.presence.p.avatar, 8), tag });
          }
        }
      } catch { /* one bad peer must not block the others */ }
    }
    // Mid-game, a player who drops out keeps their seat for a while (marked away) so a reload
    // or a phone switching apps does not cost them the game. Elsewhere they simply leave.
    for (const gp of [...g.players]) {
      if (present.has(gp.id)) continue;
      if (g.phase === 'round' && !gp.spectator) {
        setAway(g, gp.id, true, t);
        if (!ctx.awaySince.has(gp.id)) ctx.awaySince.set(gp.id, t);
      } else {
        ctx.awaySince.delete(gp.id);
        removePlayer(g, gp.id, t);
      }
    }
    for (const p of players) {
      try {
        const a = p.presence.a;
        if (a && typeof a.n === 'number' && a.n > (ctx.seen.get(p.peer) || 0)) {
          ctx.seen.set(p.peer, a.n);
          if (p.peer !== ctx.me) submit(g, p.peer, str(a.t, 60), t);
        }
        // A category pick is counted once: the game drops it when it changes the question.
        const c = p.presence.c;
        if (c && typeof c.n === 'number' && c.n > (ctx.seenVote.get(p.peer) || 0)) {
          ctx.seenVote.set(p.peer, c.n);
          if (p.peer !== ctx.me) vote(g, p.peer, str(c.id, 24));
        }
      } catch { /* ignore */ }
    }
    publish();
  }

  function pump() {
    if (!ctx || !ctx.isHost) return;
    const g = ctx.game;
    const t = now();
    for (const [id, since] of [...ctx.awaySince]) {
      if (t - since >= AWAY_GRACE_MS || !g.players.some((p) => p.id === id)) { ctx.awaySince.delete(id); removePlayer(g, id, t); }
    }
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
    ctx.seenVote = new Map(players.map((p) => [p.peer, p.presence.c ? p.presence.c.n : 0]));
    ctx.betweenAt = null;
    ctx.lastSeq = -1;
    ctx.awaySince = new Map();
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
      if (ctx.state && Array.isArray(ctx.state.kicked) && ctx.state.kicked.includes(ctx.me) && !ctx.joining) {
        notice = 'kicked';
        teardown().then(emit);
        return;
      }
      emit();
      return;
    }
    if (ctx.hadHost && ctx.me && players.length) {
      const first = players.map((p) => p.peer).sort()[0];
      if (first === ctx.me) {
        ctx.isPublic = !!(ctx.state && ctx.state.pub);
        const g = ctx.state ? restoreGame(ctx.state, rng, CATEGORIES, now()) : createGame({}, rng);
        g.usedPromptIds = [...new Set([...memory.load(), ...g.usedPromptIds])];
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
    g.usedPromptIds = memory.load();
    addPlayer(g, { id: mine.me, nick: profile.nick, avatar: profile.avatar, tag: seatTag(profile.pid) });
    await nroom.presence({ p: presenceOf(profile) });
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
    mine.joining = true;
    notice = null;
    mine.unsub = nroom.onPeers(reconcile);
    await nroom.presence({ p: presenceOf(profile) });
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
    mine.joining = false;
    if (!seated) {
      const refused = mine.state && Array.isArray(mine.state.kicked) && mine.state.kicked.includes(mine.me);
      if (ctx === mine) await teardown();
      emit();
      return { ok: false, reason: refused ? 'kicked' : 'full' };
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

  function sendVote(categoryId) {
    if (!ctx || !ctx.me) return;
    const id = str(categoryId, 24);
    if (ctx.isHost) {
      vote(ctx.game, ctx.me, id);
      publish();
    } else {
      ctx.myC += 1;
      ctx.nroom.presence({ c: { n: ctx.myC, id } });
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
    sendVote,
    startGame: () => hostOnly((g, t) => start(g, t)),
    setSettings: (s) => hostOnly((g) => configure(g, s)),
    kick: (id) => hostOnly((g, t) => (id !== ctx.me ? kick(g, id, t) : false)),
    takeNotice,
    rematch: () => hostOnly((g) => { if (g.phase === 'over') engineRematch(g); else return false; }),
    pump,
  };
}
