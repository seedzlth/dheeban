import { CATEGORIES } from './content.js';
import { matchAnswer } from './normalize.js';

export const MAX_PLAYERS = 10;
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const TURN_MIN = 10;
export const TURN_MAX = 90;
export const POINTS = { 1: 10, 2: 20, 3: 35 };
export const ROUND_BONUS = 50;
const WARN_MS = 5000;
const MIN_PASS_MS = 8000;

const clamp = (n, lo, hi, d) => (Number.isFinite(+n) ? Math.min(hi, Math.max(lo, Math.round(+n))) : d);

function cleanNick(s) {
  const t = (typeof s === 'string' ? s : '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\u2800\u3164\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(t).slice(0, 16).join('') || 'لاعب';
}

export function createGame(settings = {}, rng = Math.random, bank = CATEGORIES) {
  const ids = bank.map((c) => c.id);
  const chosen = (settings.categories || []).filter((id) => ids.includes(id));
  return {
    settings: {
      categories: chosen.length ? chosen : ids,
      rounds: clamp(settings.rounds, 1, 10, 3),
      turnMax: clamp(settings.turnMax, TURN_MIN, TURN_MAX, 30),
    },
    rng,
    bank,
    phase: 'lobby',
    players: [],
    seq: 0,
    clock: 0,
    roundNo: 0,
    prompt: null,
    category: null,
    used: [],
    usedNames: [],
    usedPromptIds: [],
    promptNo: 0,
    swapped: 0,
    failed: {},
    turn: null,
    fuseEnd: null,
    last: null,
    result: null,
  };
}

const bump = (g) => { g.seq++; };
const player = (g, id) => g.players.find((p) => p.id === id);
const alive = (g) => g.players.filter((p) => p.alive);
const loSec = (g) => Math.round(g.settings.turnMax / 3);
const minPass = (g) => Math.min(MIN_PASS_MS, loSec(g) * 1000);

function newFuseMs(g) {
  const lo = loSec(g);
  const hi = g.settings.turnMax;
  return (lo + Math.floor(g.rng() * (hi - lo + 1))) * 1000;
}

function isWarn(g) {
  if (g.phase !== 'round' || g.fuseEnd == null) return false;
  const left = g.fuseEnd - g.clock;
  return left > 0 && left <= WARN_MS;
}

function nextAliveAfter(g, id) {
  const all = g.players;
  const i = all.findIndex((p) => p.id === id);
  for (let k = 1; k <= all.length; k++) {
    const p = all[(i + k + all.length) % all.length];
    if (p.alive && p.id !== id) return p.id;
  }
  return null;
}

// The next holder inherits the remaining time, but never less than the minimum.
function passFuse(g, now) {
  const remaining = Math.max(g.fuseEnd - now, minPass(g));
  g.fuseEnd = now + remaining;
}

export function addPlayer(g, { id, nick, avatar }) {
  if (player(g, id) || g.players.length >= MAX_PLAYERS) return false;
  g.players.push({
    id,
    nick: cleanNick(nick),
    avatar: (typeof avatar === 'string' && avatar.trim() ? avatar : '🐺').slice(0, 8),
    lives: START_LIVES,
    score: 0,
    alive: false,
    spectator: g.phase !== 'lobby',
  });
  bump(g);
  return true;
}

export function removePlayer(g, id, now = g.clock) {
  const p = player(g, id);
  if (!p) return;
  g.clock = Math.max(g.clock, now);
  const wasHolder = g.phase === 'round' && g.turn === id;
  const successor = wasHolder ? nextAliveAfter(g, id) : null;
  p.alive = false;
  g.players.splice(g.players.indexOf(p), 1);
  bump(g);
  if (g.phase === 'between' && g.players.length < 2) { g.phase = 'over'; bump(g); return; }
  if (g.phase !== 'round') return;
  const left = alive(g);
  if (left.length <= 1) return endRound(g, 'last');
  if (wasHolder) {
    giveTurn(g, successor);
    passFuse(g, g.clock);
  }
}

function pickPrompt(g) {
  const pool = g.bank
    .filter((c) => g.settings.categories.includes(c.id))
    .flatMap((c) => c.prompts.map((p) => ({ p, c })));
  const cur = g.prompt ? g.prompt.id : null;
  let fresh = pool.filter(({ p }) => !g.usedPromptIds.includes(p.id) && p.id !== cur);
  if (!fresh.length) { g.usedPromptIds = []; fresh = pool.filter(({ p }) => p.id !== cur); }
  if (!fresh.length) fresh = pool;
  const { p, c } = fresh[Math.floor(g.rng() * fresh.length) % fresh.length];
  g.usedPromptIds.push(p.id);
  g.prompt = p;
  g.category = c;
  g.promptNo++;
  g.used = [];
  g.usedNames = [];
  g.failed = {};
}

// Hand the wolf to `id`. If that player failed on the current question (the wolf
// howled on them) and the turn has come back round to them, the question changes.
function giveTurn(g, id) {
  g.turn = id;
  if (id && g.prompt && g.failed[id] === g.prompt.id) {
    pickPrompt(g);
    g.swapped = g.promptNo;
  }
}

function startRound(g, now) {
  g.roundNo++;
  g.clock = now;
  pickPrompt(g);
  g.swapped = 0;
  for (const p of g.players) {
    p.spectator = false;
    p.alive = true;
    p.lives = START_LIVES;
  }
  g.result = null;
  g.last = null;
  g.phase = 'round';
  g.turn = g.players[(g.roundNo - 1) % g.players.length].id;
  g.fuseEnd = now + newFuseMs(g);
  bump(g);
}

export function start(g, now) {
  if (g.phase !== 'lobby' || g.players.length < 2) return false;
  startRound(g, now);
  return true;
}

export function nextRound(g, now) {
  if (g.phase !== 'between') return false;
  if (g.players.length < 2) { g.phase = 'over'; bump(g); return true; }
  startRound(g, now);
  return true;
}

export function rematch(g) {
  g.phase = 'lobby';
  g.roundNo = 0;
  g.usedPromptIds = [];
  g.failed = {};
  g.prompt = null;
  g.category = null;
  g.used = [];
  g.usedNames = [];
  g.turn = null;
  g.fuseEnd = null;
  g.last = null;
  g.result = null;
  for (const p of g.players) {
    p.score = 0;
    p.lives = START_LIVES;
    p.alive = false;
    p.spectator = false;
  }
  bump(g);
}

function endRound(g, reason) {
  let winner = null;
  if (reason === 'last') {
    winner = alive(g)[0] || null;
  } else {
    const order = new Map(g.players.map((p, i) => [p.id, i]));
    winner = alive(g)
      .slice()
      .sort((a, b) => b.lives - a.lives || b.score - a.score || order.get(a.id) - order.get(b.id))[0] || null;
  }
  if (winner) winner.score += ROUND_BONUS;
  g.result = { winnerId: winner ? winner.id : null, reason, round: g.roundNo };
  g.phase = g.roundNo >= g.settings.rounds ? 'over' : 'between';
  g.turn = null;
  g.fuseEnd = null;
  bump(g);
}

function resolvePop(g, now) {
  const p = player(g, g.turn);
  if (!p) return endRound(g, 'last');
  p.lives -= 1;
  const eliminated = p.lives <= 0;
  if (eliminated) p.alive = false;
  g.last = { type: 'pop', by: p.id, eliminated, seq: g.seq + 1 };
  if (alive(g).length <= 1) return endRound(g, 'last');
  if (!eliminated && g.prompt) g.failed[p.id] = g.prompt.id;
  giveTurn(g, nextAliveAfter(g, p.id));
  g.fuseEnd = now + newFuseMs(g);
  bump(g);
}

export function tick(g, now) {
  const before = isWarn(g);
  g.clock = now;
  if (g.phase === 'round' && now >= g.fuseEnd) {
    resolvePop(g, now);
    return true;
  }
  if (isWarn(g) !== before) { bump(g); return true; }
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
  const entry = matchAnswer(text, g.prompt.entries, g.used);
  if (!entry) return reject(g, id, 'unknown');
  if (g.used.includes(entry.id)) return reject(g, id, 'duplicate');
  const p = player(g, id);
  const points = POINTS[entry.tier];
  const lifeGained = entry.tier === 3 && p.lives < MAX_LIVES;
  p.score += points;
  if (lifeGained) p.lives += 1;
  g.used.push(entry.id);
  g.usedNames.push(entry.names[0]);
  g.last = { type: 'answer', by: id, name: entry.names[0], tier: entry.tier, points, lifeGained, seq: g.seq + 1 };
  if (g.used.length >= g.prompt.entries.length) {
    endRound(g, 'bank');
  } else {
    passFuse(g, now);
    giveTurn(g, nextAliveAfter(g, id));
    bump(g);
  }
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
    round: g.roundNo
      ? { no: g.roundNo, total: g.settings.rounds, prompt: g.prompt.text, category: g.category.title, pno: g.promptNo, swapped: g.swapped || 0 }
      : null,
    players: g.players.map((p) => ({
      id: p.id, nick: p.nick, avatar: p.avatar, lives: p.lives, score: p.score,
      alive: p.alive, spectator: p.spectator,
    })),
    turn: g.turn,
    used: g.usedNames.slice(),
    last: g.last,
    warn: isWarn(g),
    result: g.result,
    ranking: null,
  };
  if (g.phase === 'over') {
    const order = new Map(g.players.map((p, i) => [p.id, i]));
    state.ranking = g.players
      .slice()
      .sort((a, b) => b.score - a.score || order.get(a.id) - order.get(b.id))
      .map((p) => p.id);
  }
  return state;
}

export function configure(g, s = {}) {
  if (g.phase !== 'lobby') return false;
  const ids = g.bank.map((c) => c.id);
  if (Array.isArray(s.categories)) {
    const chosen = s.categories.filter((id) => ids.includes(id));
    if (chosen.length) g.settings.categories = chosen;
  }
  if (s.rounds != null) g.settings.rounds = clamp(s.rounds, 1, 10, g.settings.rounds);
  if (s.turnMax != null) g.settings.turnMax = clamp(s.turnMax, TURN_MIN, TURN_MAX, g.settings.turnMax);
  bump(g);
  return true;
}

// Rebuild a game from a published public state (host migration). The new host
// starts a fresh fuse; answers already given stay used.
export function restoreGame(st, rng = Math.random, bank = CATEGORIES, now = 0) {
  const g = createGame(st.settings, rng, bank);
  g.phase = st.phase;
  g.clock = now;
  g.seq = st.seq || 0;
  g.players = st.players.map((p) => ({ ...p }));
  g.roundNo = st.round ? st.round.no : 0;
  g.turn = st.turn;
  g.last = st.last;
  g.result = st.result;
  if (st.round) {
    for (const c of bank) {
      const p = c.prompts.find((x) => x.text === st.round.prompt && c.title === st.round.category);
      if (p) { g.prompt = p; g.category = c; g.usedPromptIds = [p.id]; g.promptNo = st.round.pno || 0; g.swapped = st.round.swapped || 0; }
    }
    if (g.prompt) {
      g.usedNames = (st.used || []).slice();
      g.used = g.usedNames
        .map((n) => matchAnswer(n, g.prompt.entries))
        .filter(Boolean)
        .map((e) => e.id);
    }
  }
  if (g.phase === 'round') g.fuseEnd = now + newFuseMs(g);
  return g;
}
