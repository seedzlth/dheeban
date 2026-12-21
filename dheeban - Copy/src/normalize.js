// Answer matching: exact first, then autocorrect (about 50% similarity), then a
// phonetic fallback so an answer typed in English letters can match an Arabic name.

const TASHKEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ALEF_FORMS = /[\u0622\u0623\u0625\u0671]/g;
const LATIN = /[a-z]/;

export function normalizeAr(input) {
  let s = String(input ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toLowerCase();
  s = s
    .replace(TASHKEEL, '')
    .replace(TATWEEL, '')
    .replace(ALEF_FORMS, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0649\u06CC]/g, '\u064A')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u06A9/g, '\u0643')
    .replace(/\u06AF/g, '\u062C')
    .replace(/\u067E/g, '\u0628')
    .replace(/\u0686/g, '\u062C')
    .replace(/\u06A4/g, '\u0641')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map(stripArticle)
    .filter(Boolean)
    .join(' ');
}

function stripArticle(word) {
  if (word === 'the') return '';
  if (word === '\u0627\u0644\u0644\u0647') return word; // الله stays whole
  if (word.startsWith('\u0627\u0644') && word.length - 2 >= 2) return word.slice(2);
  return word;
}

// ---------- phonetic skeleton (Arabic letters and English letters share one alphabet) ----------
const AR_SKEL = {
  'ب': 'b', 'ت': 't', 'ط': 't', 'ث': 's', 'ج': 'g', 'غ': 'g', 'ح': 'h', 'ه': 'h', 'خ': 'k',
  'د': 'd', 'ض': 'd', 'ذ': 'z', 'ظ': 'z', 'ز': 'z', 'ر': 'r', 'س': 's', 'ص': 's', 'ش': 's',
  'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
};
function arSkeleton(s) {
  return s.split(' ').map((w) => {
    let out = '';
    for (const ch of w) out += AR_SKEL[ch] || '';
    return out.replace(/h$/, '');
  }).join('').replace(/(.)\1+/g, '$1');
}
function latinSkeleton(s) {
  return s.split(' ').map((w) => {
    let x = w.replace(/^(al|el)(?=[a-z]{3,})/, '');
    x = x
      .replace(/sh|ch|th|ts|tz|x|c(?=[eiy])/g, 's')
      .replace(/kh|ck|q|c/g, 'k')
      .replace(/ph|v/g, 'f')
      .replace(/dh/g, 'z')
      .replace(/gh|j/g, 'g')
      .replace(/p/g, 'b')
      .replace(/[aeiouwy]/g, '')
      .replace(/[^a-z]/g, '');
    return x.replace(/h$/, '');
  }).join('').replace(/(.)\1+/g, '$1');
}

// ---------- similarity ----------
function lev(a, b) {
  if (a === b) return 0;
  const A = Array.from(a);
  const B = Array.from(b);
  if (!A.length) return B.length;
  if (!B.length) return A.length;
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[B.length];
}

export function similarity(a, b) {
  const max = Math.max(Array.from(a).length, Array.from(b).length);
  return max ? 1 - lev(a, b) / max : 0;
}

export const FUZZY_MIN = 0.5;

// Short words get at most one typo; longer words get the 50% rule.
function fuzzyScore(key, name) {
  const s = similarity(key, name);
  const len = Math.min(Array.from(key).length, Array.from(name).length);
  if (len <= 4) return lev(key, name) <= 1 ? s : 0;
  return s > FUZZY_MIN ? s : 0;
}

const cache = new WeakMap();

function formsOf(entry) {
  let f = cache.get(entry);
  if (!f) {
    const keys = entry.names.map(normalizeAr).filter(Boolean);
    f = {
      keys,
      compact: keys.map((k) => k.replace(/ /g, '')),
      skel: keys.map((k) => (LATIN.test(k) ? latinSkeleton(k) : arSkeleton(k))),
    };
    cache.set(entry, f);
  }
  return f;
}

// `used` (optional): ids already said. Among fuzzy candidates an unused entry wins,
// so a near-miss of a new answer is not reported as a duplicate.
export function matchAnswer(input, entries, used) {
  const key = normalizeAr(input);
  if (!key) return null;
  const compact = key.replace(/ /g, '');
  const isUsed = (e) => !!used && (used.has ? used.has(e.id) : used.includes(e.id));

  // 1) exact (spaces ignored)
  for (const e of entries) {
    const f = formsOf(e);
    if (f.keys.includes(key) || f.compact.includes(compact)) return e;
  }

  // 2) autocorrect in the same script
  let best = null;
  const consider = (e, score) => {
    if (!score) return;
    const u = isUsed(e);
    if (!best || (best.u && !u) || (best.u === u && score > best.score)) best = { e, score, u };
  };
  for (const e of entries) {
    const f = formsOf(e);
    let top = 0;
    for (const k of f.compact) top = Math.max(top, fuzzyScore(compact, k));
    consider(e, top);
  }
  if (best) return best.e;

  // 3) phonetic: English letters against Arabic names (and the other way round)
  const sk = LATIN.test(key) ? latinSkeleton(key) : arSkeleton(key);
  if (Array.from(sk).length < 3) return null;
  for (const e of entries) {
    const f = formsOf(e);
    let top = 0;
    for (const k of f.skel) {
      if (Array.from(k).length < 3) continue;
      const s = similarity(sk, k);
      if (s >= 0.75) top = Math.max(top, s);
    }
    consider(e, top);
  }
  return best ? best.e : null;
}
