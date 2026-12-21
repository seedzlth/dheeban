// Daily challenge: seven general prompts per day, the same for everyone, 25 s each.
import { CATEGORIES } from './content.js';
import { matchAnswer } from './normalize.js';

export const DAILY_COUNT = 7;
export const DAILY_SECONDS = 25;
const POINTS = { 1: 10, 2: 20, 3: 35 };

const pad = (n) => String(n).padStart(2, '0');
export const dailyKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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

// One prompt per category first (so the set is general), then any leftovers, up to seven.
export function dailyPrompts(key, bank = CATEGORIES) {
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
