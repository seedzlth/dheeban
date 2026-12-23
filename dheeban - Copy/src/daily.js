// Daily challenge: seven general prompts per day, the same for everyone, 25 s each.
import { CATEGORIES } from './content.js';
import { matchAnswer } from './normalize.js';

export const DAILY_COUNT = 7;
export const DAILY_SECONDS = 25;
const POINTS = { 1: 10, 2: 20, 3: 35 };

const pad = (n) => String(n).padStart(2, '0');
// The day turns over at midnight Riyadh time (UTC+3, no daylight saving) for everyone, so
// results shared across the Gulf are about the same puzzle.
const RIYADH_MS = 3 * 3600 * 1000;
export const dailyKey = (d = new Date()) => {
  const r = new Date(d.getTime() + RIYADH_MS);
  return `${r.getUTCFullYear()}-${pad(r.getUTCMonth() + 1)}-${pad(r.getUTCDate())}`;
};
// Puzzle number for sharing ("ذيبان #12"), counted from the first daily.
const FIRST_DAY = Date.UTC(2026, 11, 1);
export const dailyNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.max(1, Math.round((Date.UTC(y, m - 1, d) - FIRST_DAY) / 86400000) + 1);
};
export const msToNextDaily = (now = Date.now()) => {
  const r = now + RIYADH_MS;
  return 86400000 - (r % 86400000);
};
// One square per accepted answer by rarity, ⬛ for a question with none.
const SQUARE = { 1: '🟩', 2: '🟨', 3: '🟪' };
export const dailyGrid = (per) => per.map((q) => ((q.tiers && q.tiers.length) ? q.tiers.map((t) => SQUARE[t] || SQUARE[1]).join('') : '⬛'));

function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The questions of day `n` since the first daily. Every day takes seven from seven different
// categories, always the ones that have waited longest, so a question is not seen again soon.
// Walking the days from the first one gives every player the same answer.
function scheduled(n, bank) {
  const lastUsed = new Map();
  let today = [];
  for (let d = 0; d <= n; d++) {
    const rng = mulberry32(seedFrom(`dheeban:day:${d}`));
    const waiting = shuffled(bank.flatMap((c) => c.prompts.map((p) => ({ p, c }))), rng)
      .sort((a, b) => (lastUsed.get(a.p.id) ?? -1) - (lastUsed.get(b.p.id) ?? -1));
    const cats = new Set();
    today = [];
    for (const { p, c } of waiting) {
      if (today.length === DAILY_COUNT) break;
      if (cats.has(c.id)) continue;
      cats.add(c.id);
      today.push(p);
    }
    for (const p of today) lastUsed.set(p.id, d);
  }
  return today;
}

// A date key gives that day's set; any other key (a practice run) gives a random set.
export function dailyPrompts(key, bank = CATEGORIES) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return scheduled(dailyNumber(key) - 1, bank);
  const rng = mulberry32(seedFrom(`dheeban:${key}`));
  const firsts = [];
  const rest = [];
  for (const c of shuffled(bank, rng)) {
    const ps = shuffled(c.prompts, rng);
    if (ps.length) firsts.push(ps[0]);
    rest.push(...ps.slice(1));
  }
  return [...firsts, ...shuffled(rest, rng)].slice(0, DAILY_COUNT);
}

// Mutates `used` (a Set of entry ids) only when the answer is accepted.
export function judge(prompt, used, text) {
  if (!String(text ?? '').trim()) return { ok: false, reason: 'empty' };
  const entry = matchAnswer(text, prompt.entries, used);
  if (!entry) return { ok: false, reason: 'unknown' };
  if (used.has(entry.id)) return { ok: false, reason: 'duplicate' };
  used.add(entry.id);
  return { ok: true, points: POINTS[entry.tier], tier: entry.tier, name: entry.names[0] };
}

export function dailyStreak(prev, key) {
  if (!prev || !prev.last) return 1;
  if (prev.last === key) return prev.count;
  const [y, m, d] = key.split('-').map(Number);
  const before = new Date(Date.UTC(y, m - 1, d - 1));
  const yesterday = `${before.getUTCFullYear()}-${pad(before.getUTCMonth() + 1)}-${pad(before.getUTCDate())}`;
  return prev.last === yesterday ? prev.count + 1 : 1;
}
