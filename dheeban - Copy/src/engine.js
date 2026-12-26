// Game rules, modelled on the "pass it before it pops" party format:
// - every turn has its own timer of turnMax seconds, shown to everyone
// - when the wolf howls (the timer runs out) the holder loses a heart and a new question
//   starts, after a short freeze
// - a question already asked is not asked again until the others have been
// - after a number of accepted answers the question changes too
// - each answer fills the player's meter (rarer = more); a full meter gives a heart
// - a knocked-out player picks the category of the next question (most picked wins)
// - an answer within FAST_MS of getting the wolf fills the meter by FAST_BONUS
// - one game per match: the last player standing wins
import { CATEGORIES } from './content.js';
import { matchAnswer } from './normalize.js';
import { isOffensive } from './blocklist.js';

export const MAX_PLAYERS = 10;
export const START_LIVES = 3;
export const HEART_CAP = 5;
export const MAX_HEART_CAP = 10;
export const TURN_MIN = 10;
export const TURN_MAX = 90;
export const METER_TARGET = 300;
export const METER_STEP = 50;
export const MAX_METER_TARGET = 5000;
export const METER_BY_TIER = { 1: 10, 2: 30, 3: 60 };
export const POINTS = METER_BY_TIER;
export const CATEGORY_THRESHOLD = 8;
export const FAST_MS = 3000;
export const FAST_BONUS = 1.5;
export const COUNTDOWN_MS = 3000;
export const POP_FREEZE_MS = 1500;
export const CATEGORY_SWAP_MS = 1300;
export const AWAY_GRACE_MS = 60000; // a player who drops out keeps their seat this long

const clamp = (n, lo, hi, d) => (Number.isFinite(+n) ? Math.min(hi, Math.max(lo, Math.round(+n))) : d);

function cleanNick(s) {
  const t = (typeof s === 'string' ? s : '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\u2800\u3164\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const nick = Array.from(t).slice(0, 16).join('');
  return nick && !isOffensive(nick) ? nick : 'لاعب';
}

function cleanSettings(s = {}, base = {}, ids = []) {
  const chosen = (Array.isArray(s.categories) ? s.categories : []).filter((id) => ids.includes(id));
  const maxLives = clamp(s.maxLives, 1, MAX_HEART_CAP, base.maxLives ?? HEART_CAP);
  return {
    categories: chosen.length ? chosen : (base.categories || ids),
    lives: Math.min(maxLives, clamp(s.lives, 1, MAX_HEART_CAP, base.lives ?? START_LIVES)),
    maxLives,
    turnMax: clamp(s.turnMax, TURN_MIN, TURN_MAX, base.turnMax ?? 20),
    meterTarget: Math.round(clamp(s.meterTarget, METER_STEP, MAX_METER_TARGET, base.meterTarget ?? METER_TARGET) / METER_STEP) * METER_STEP,
  };
}

export function createGame(settings = {}, rng = Math.random, bank = CATEGORIES) {
  return {
    settings: cleanSettings(settings, {}, bank.map((c) => c.id)),
    rng,
    bank,
    phase: 'lobby',
    players: [],
    seq: 0,
    clock: 0,
    gameNo: 0,
    prompt: null,
    category: null,
    used: [],
    usedNames: [],
    usedPromptIds: [],
    roomPromptIds: [], // the ones asked in this room; usedPromptIds may also hold the host's own history
    kicked: [],  // connection ids the host removed (they are told, and not seated again)
    banned: [],  // their seat tags, so a reload does not bring them back
    promptNo: 0,
    why: null,
    turn: null,
    turnAt: null, // when the holder could first answer (for the speed bonus)
    votes: {},    // knocked-out player id -> category id for the next question
    fuseEnd: null,
    freezeUntil: 0,
    wait: null,
    last: null,
    result: null,
  };
}

const bump = (g) => { g.seq++; };
const player = (g, id) => g.players.find((p) => p.id === id);
const alive = (g) => g.players.filter((p) => p.alive);
const turnMs = (g) => g.settings.turnMax * 1000;

// Next player in seat order. Players who dropped out (away) are skipped while anyone
// present is still in the game.
function nextAliveAfter(g, id) {
  const all = g.players;
  const i = all.findIndex((p) => p.id === id);
  let fallback = null;
  for (let k = 1; k <= all.length; k++) {
    const p = all[(i + k + all.length) % all.length];
    if (!p.alive || p.id === id) continue;
    if (!p.away) return p.id;
    if (!fallback) fallback = p.id;
  }
  return fallback;
}

// Whoever gets the wolf gets a full turn of their own.
function passFuse(g, now) {
  g.fuseEnd = Math.max(now, g.freezeUntil) + turnMs(g);
}

// A pause (countdown, pop, new question) during which nobody can answer and the fuse waits.
function freeze(g, now, ms, kind) {
  g.freezeUntil = now + ms;
  g.wait = { kind, ms, seq: g.seq + 1 };
}

// The category most knocked-out players picked (a tie is settled by chance), or null.
function votedCategory(g) {
  const count = new Map();
  for (const c of Object.values(g.votes)) count.set(c, (count.get(c) || 0) + 1);
  if (!count.size) return null;
  const best = Math.max(...count.values());
  const top = [...count.keys()].filter((c) => count.get(c) === best);
  return top[Math.floor(g.rng() * top.length) % top.length];
}

// Only players who are out of a running game choose; spectators do not.
export function vote(g, id, categoryId) {
  const p = player(g, id);
  if (g.phase !== 'round' || !p || p.alive || p.spectator || !g.settings.categories.includes(categoryId)) return false;
  if (g.votes[id] !== categoryId) { g.votes = { ...g.votes, [id]: categoryId }; bump(g); }
  return true;
}

// The questions this room was asked, as one bit per question of the bank (in hex). It is
// published so the next host does not repeat them, and it is short because a presence has little
// room. Players have seen all of these; the host's own history is left out, as it would narrow
// down what comes next.
const promptIds = (bank) => bank.flatMap((c) => c.prompts.map((p) => p.id));

function packAsked(g) {
  const asked = new Set(g.roomPromptIds);
  const ids = promptIds(g.bank);
  let hex = '';
  for (let i = 0; i < ids.length; i += 4) {
    let n = 0;
    for (let b = 0; b < 4; b++) if (asked.has(ids[i + b])) n |= 1 << b;
    hex += n.toString(16);
  }
  return hex;
}

function unpackAsked(hex, bank) {
  const ids = promptIds(bank);
  if (typeof hex !== 'string' || hex.length !== Math.ceil(ids.length / 4) || !/^[0-9a-f]+$/.test(hex)) return [];
  return ids.filter((_, i) => (parseInt(hex[i >> 2], 16) >> (i % 4)) & 1);
}

function pickPrompt(g, why) {
  let pool = g.bank
    .filter((c) => g.settings.categories.includes(c.id))
    .flatMap((c) => c.prompts.map((p) => ({ p, c })));
  const cur = g.prompt ? g.prompt.id : null;
  const want = votedCategory(g);
  g.votes = {};
  const wanted = pool.filter(({ p, c }) => c.id === want && p.id !== cur);
  if (wanted.length) pool = wanted;
  const asked = new Set(g.usedPromptIds);
  let fresh = pool.filter(({ p }) => !asked.has(p.id) && p.id !== cur);
  if (!fresh.length) {
    // Everything here was asked: forget these questions only, and go round again.
    const ids = new Set(pool.map(({ p }) => p.id));
    if (!wanted.length) {
      g.usedPromptIds = g.usedPromptIds.filter((id) => !ids.has(id));
      g.roomPromptIds = g.roomPromptIds.filter((id) => !ids.has(id));
    }
    fresh = pool.filter(({ p }) => p.id !== cur);
  }
  if (!fresh.length) fresh = pool;
  // The category is drawn first (and not the one just played), so a category with many
  // questions does not crowd out the others.
  const last = g.category ? g.category.id : null;
  let cats = [...new Set(fresh.map((x) => x.c))];
  if (cats.length > 1) cats = cats.filter((x) => x.id !== last);
  const cat = cats[Math.floor(g.rng() * cats.length) % cats.length];
  const inCat = fresh.filter((x) => x.c === cat);
  const { p, c } = inCat[Math.floor(g.rng() * inCat.length) % inCat.length];
  g.usedPromptIds.push(p.id);
  if (!g.roomPromptIds.includes(p.id)) g.roomPromptIds.push(p.id);
  g.prompt = p;
  g.category = c;
  g.promptNo++;
  g.why = why;
  g.used = [];
  g.usedNames = [];
}

const threshold = (g) => Math.min(CATEGORY_THRESHOLD, g.prompt ? g.prompt.entries.length : CATEGORY_THRESHOLD);

export function addPlayer(g, { id, nick, avatar, tag }) {
  if (player(g, id) || g.players.length >= MAX_PLAYERS) return false;
  g.players.push({
    id,
    nick: cleanNick(nick),
    avatar: (typeof avatar === 'string' && avatar.trim() ? avatar : '🐺').slice(0, 8),
    lives: g.settings.lives,
    score: 0,
    meter: 0,
    answers: 0,
    pops: 0,
    place: null,
    alive: false,
    away: false,
    tag: typeof tag === 'string' ? tag.slice(0, 12) : '',
    spectator: g.phase !== 'lobby',
  });
  bump(g);
  return true;
}

function finish(g) {
  const left = alive(g);
  const winner = left.length === 1 ? left[0] : null;
  if (winner) winner.place = 1;
  g.result = { winnerId: winner ? winner.id : null, game: g.gameNo };
  g.phase = 'over';
  g.turn = null;
  g.fuseEnd = null;
  g.wait = null;
  bump(g);
}

export function removePlayer(g, id, now = g.clock) {
  const p = player(g, id);
  if (!p) return;
  g.clock = Math.max(g.clock, now);
  const wasHolder = g.phase === 'round' && g.turn === id;
  const successor = wasHolder ? nextAliveAfter(g, id) : null;
  p.alive = false;
  g.players.splice(g.players.indexOf(p), 1);
  delete g.votes[id];
  bump(g);
  if (g.phase !== 'round') return;
  if (alive(g).length <= 1) return finish(g);
  if (wasHolder) {
    g.turn = successor;
    passFuse(g, g.clock);
    g.turnAt = Math.max(g.clock, g.freezeUntil);
  }
}

export function start(g, now) {
  if (g.phase !== 'lobby' || g.players.length < 2) return false;
  g.gameNo++;
  g.clock = now;
  g.prompt = null;
  g.votes = {};
  pickPrompt(g, 'start');
  for (const p of g.players) {
    Object.assign(p, { spectator: false, alive: true, lives: g.settings.lives, score: 0, meter: 0, answers: 0, pops: 0, place: null });
  }
  g.result = null;
  g.last = null;
  g.phase = 'round';
  g.turn = g.players[(g.gameNo - 1) % g.players.length].id;
  freeze(g, now, COUNTDOWN_MS, 'countdown');
  g.turnAt = g.freezeUntil;
  g.fuseEnd = g.freezeUntil + turnMs(g);
  bump(g);
  return true;
}

// The host removes a player from the room; they cannot come back to it.
export function kick(g, id, now = g.clock) {
  const p = player(g, id);
  if (!p) return false;
  refuse(g, id, p.tag);
  removePlayer(g, id, now);
  return true;
}

// Remember a connection (and its seat tag) that may not sit in this room.
export function refuse(g, id, tag) {
  if (id && !g.kicked.includes(id)) g.kicked = [...g.kicked, id].slice(-20);
  if (tag && !g.banned.includes(tag)) g.banned = [...g.banned, tag].slice(-20);
  bump(g);
}

// A player whose connection dropped stays seated, marked away; if they held the wolf it
// moves on at once so nobody waits for them.
export function setAway(g, id, away, now = g.clock) {
  const p = player(g, id);
  if (!p || p.away === !!away) return false;
  g.clock = Math.max(g.clock, now);
  p.away = !!away;
  if (p.away && g.phase === 'round' && g.turn === id) {
    const next = nextAliveAfter(g, id);
    if (next && next !== id) { g.turn = next; passFuse(g, g.clock); g.turnAt = Math.max(g.clock, g.freezeUntil); }
  }
  bump(g);
  return true;
}

// The player came back on a new connection: same seat, hearts and points, new id.
export function rekey(g, oldId, newId, now = g.clock) {
  const p = player(g, oldId);
  if (!p || player(g, newId)) return false;
  p.id = newId;
  if (g.turn === oldId) g.turn = newId;
  if (g.votes[oldId]) { g.votes[newId] = g.votes[oldId]; delete g.votes[oldId]; }
  if (g.result && g.result.winnerId === oldId) g.result.winnerId = newId;
  setAway(g, newId, false, now);
  bump(g);
  return true;
}

// Kept for the network layer: there are no separate rounds any more.
export function nextRound() { return false; }

export function rematch(g) {
  g.phase = 'lobby';
  g.prompt = null;
  g.category = null;
  g.used = [];
  g.usedNames = [];
  g.turn = null;
  g.votes = {};
  g.fuseEnd = null;
  g.wait = null;
  g.last = null;
  g.result = null;
  for (const p of g.players) {
    Object.assign(p, { score: 0, meter: 0, answers: 0, pops: 0, place: null, lives: g.settings.lives, alive: false, spectator: false });
  }
  bump(g);
}

function resolvePop(g, now) {
  const p = player(g, g.turn);
  if (!p) return finish(g);
  p.lives -= 1;
  p.pops += 1;
  const eliminated = p.lives <= 0;
  if (eliminated) {
    p.place = alive(g).length;
    p.alive = false;
  }
  g.last = { type: 'pop', by: p.id, eliminated, seq: g.seq + 1 };
  if (alive(g).length <= 1) return finish(g);
  g.turn = nextAliveAfter(g, p.id);
  pickPrompt(g, 'pop');
  freeze(g, now, POP_FREEZE_MS, 'pop');
  g.turnAt = g.freezeUntil;
  g.fuseEnd = g.freezeUntil + turnMs(g);
  bump(g);
}

export function tick(g, now) {
  g.clock = now;
  if (g.phase === 'round' && now >= g.fuseEnd) {
    resolvePop(g, now);
    return true;
  }
  return false;
}

export function submit(g, id, text, now) {
  g.clock = now;
  if (g.phase !== 'round') return { ok: false, reason: 'phase' };
  if (now >= g.fuseEnd) {
    resolvePop(g, now);
    return { ok: false, reason: 'popped' };
  }
  if (g.turn !== id) return { ok: false, reason: 'not_turn' };
  if (now < g.freezeUntil) return { ok: false, reason: 'wait' };
  const entry = matchAnswer(text, g.prompt.entries, g.used);
  if (!entry) return reject(g, id, 'unknown');
  if (g.used.includes(entry.id)) return reject(g, id, 'duplicate');
  const p = player(g, id);
  const points = METER_BY_TIER[entry.tier] || METER_BY_TIER[1];
  const target = g.settings.meterTarget;
  p.score += points;
  p.answers += 1;
  const fast = g.turnAt != null && now - g.turnAt <= FAST_MS;
  const gain = fast ? Math.round(points * FAST_BONUS) : points;
  p.meter += gain;
  let lifeGained = false;
  if (p.meter >= target && p.lives < g.settings.maxLives) {
    p.lives += 1;
    p.meter -= target;
    lifeGained = true;
  }
  p.meter = Math.min(target, p.meter);
  g.used.push(entry.id);
  g.usedNames.push(entry.names[0]);
  g.last = { type: 'answer', by: id, name: entry.names[0], tier: entry.tier, points, gain, fast, lifeGained, seq: g.seq + 1 };
  g.turn = nextAliveAfter(g, id);
  if (g.used.length >= threshold(g)) {
    pickPrompt(g, 'cleared');
    freeze(g, now, CATEGORY_SWAP_MS, 'swap');
  }
  passFuse(g, now);
  g.turnAt = Math.max(now, g.freezeUntil);
  bump(g);
  return { ok: true, points, lifeGained, tier: entry.tier, name: entry.names[0] };
}

function reject(g, id, reason) {
  g.last = { type: 'reject', by: id, reason, seq: g.seq + 1 };
  bump(g);
  return { ok: false, reason };
}

export function publicState(g) {
  const state = {
    seq: g.seq,
    phase: g.phase,
    settings: { ...g.settings },
    maxPlayers: MAX_PLAYERS,
    round: g.prompt && g.phase !== 'lobby'
      ? { prompt: g.prompt.text, category: g.category.title, pno: g.promptNo, why: g.why, got: g.used.length, need: threshold(g) }
      : null,
    players: g.players.map((p) => ({
      id: p.id, nick: p.nick, avatar: p.avatar, lives: p.lives, score: p.score, meter: p.meter,
      answers: p.answers, pops: p.pops, place: p.place, alive: p.alive, spectator: p.spectator, away: !!p.away, tag: p.tag || '',
    })),
    turn: g.turn,
    used: g.usedNames.slice(),
    asked: packAsked(g),
    votes: { ...g.votes },
    last: g.last,
    wait: g.wait,
    fuseLeft: g.phase === 'round' && g.fuseEnd != null ? Math.max(0, g.fuseEnd - g.clock) : null,
    result: g.result,
    ranking: null,
    kicked: g.kicked.slice(),
    banned: g.banned.slice(),
  };
  if (g.phase === 'over') {
    const order = new Map(g.players.map((p, i) => [p.id, i]));
    const rank = (p) => (p.place == null ? 99 : p.place);
    state.ranking = g.players
      .slice()
      .sort((a, b) => rank(a) - rank(b) || b.score - a.score || order.get(a.id) - order.get(b.id))
      .map((p) => p.id);
  }
  return state;
}

export function configure(g, s = {}) {
  if (g.phase !== 'lobby') return false;
  g.settings = cleanSettings(s, g.settings, g.bank.map((c) => c.id));
  for (const p of g.players) p.lives = g.settings.lives;
  bump(g);
  return true;
}

// Rebuild a game from a published public state (host migration). The new host
// starts a fresh timer; answers already given stay used, and so do the questions already asked.
export function restoreGame(st, rng = Math.random, bank = CATEGORIES, now = 0) {
  const g = createGame(st.settings, rng, bank);
  g.phase = st.phase === 'between' ? 'round' : st.phase;
  g.clock = now;
  g.seq = st.seq || 0;
  g.players = st.players.map((p) => ({ meter: 0, answers: 0, pops: 0, place: null, away: false, ...p }));
  g.turn = st.turn;
  g.votes = { ...(st.votes || {}) };
  g.last = st.last;
  g.result = st.result;
  g.kicked = Array.isArray(st.kicked) ? st.kicked.slice(-20) : [];
  g.banned = Array.isArray(st.banned) ? st.banned.slice(-20) : [];
  g.roomPromptIds = unpackAsked(st.asked, bank);
  if (st.round) {
    for (const c of bank) {
      const p = c.prompts.find((x) => x.text === st.round.prompt && c.title === st.round.category);
      if (p) { g.prompt = p; g.category = c; g.promptNo = st.round.pno || 0; g.why = st.round.why || null; }
    }
    if (g.prompt) {
      if (!g.roomPromptIds.includes(g.prompt.id)) g.roomPromptIds.push(g.prompt.id);
      g.usedNames = (st.used || []).slice();
      g.used = g.usedNames
        .map((n) => matchAnswer(n, g.prompt.entries))
        .filter(Boolean)
        .map((e) => e.id);
    }
  }
  g.usedPromptIds = g.roomPromptIds.slice();
  if (g.phase === 'round') {
    if (!g.prompt) pickPrompt(g, 'start');
    if (!g.turn || !g.players.some((p) => p.id === g.turn && p.alive)) g.turn = (alive(g)[0] || {}).id || null;
    g.fuseEnd = now + turnMs(g);
  }
  return g;
}
