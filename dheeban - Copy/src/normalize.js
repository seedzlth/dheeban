// Answer matching: exact first, then autocorrect (about 50% similarity), then a
// phonetic fallback so an answer typed in English letters can match an Arabic name.

const TASHKEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ALEF_FORMS = /[\u0622\u0623\u0625\u0671]/g;
const LATIN = /[a-z]/;
const PLAIN_AR = /^[\u0621-\u063A\u0641-\u064A ]*$/;

export function normalizeAr(input) {
  let s = String(input ?? '');
  // Plain Arabic letters come out of the Unicode round trip unchanged, so they skip it.
  if (!PLAIN_AR.test(s)) s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toLowerCase();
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

const opensWithVowel = (s) => /^[aeiou\u0627\u0639]/.test(s);

// ---------- similarity ----------
// Edit distance where swapping two neighbouring letters counts as one typo (optimal string alignment).
export function lev(a, b) {
  if (a === b) return 0;
  const A = Array.from(a);
  const B = Array.from(b);
  if (!A.length) return B.length;
  if (!B.length) return A.length;
  let prev2 = null;
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
      if (prev2 && i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[B.length];
}

export function similarity(a, b) {
  const max = Math.max(Array.from(a).length, Array.from(b).length);
  return max ? 1 - lev(a, b) / max : 0;
}

// How many typos a name of this many letters forgives. Measured over every answer in the game:
// a looser rule (the old "50% similar") let about one unrelated word in eight through.
export function allowedTypos(len) {
  if (len <= 3) return 0;
  if (len <= 7) return 1;
  if (len <= 11) return 2;
  return 3;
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
      latin: keys.map((k) => LATIN.test(k)),
    };
    cache.set(entry, f);
  }
  return f;
}

// `used` (optional): ids already said. The closest answer wins; when two different answers are
// equally close the one not said yet wins, and if that still leaves a tie nothing is accepted
// (better to ask for a clearer spelling than to accept the wrong answer).
// Every answer anywhere in the game, normalised (content.js fills it). A word in here is a word in
// its own right and is never "corrected" into a different one: رمان is not a misspelt رامن.
export const knownWords = new Set();
// A missing or spare ة / ا at the end is still the same word.
const stem = (s) => s.replace(/[ها]$/, '');

// The letter a name starts with. The article "ال" does not count, but أل / إل is not the article.
export function initialOf(name, normalize = normalizeAr) {
  return /^(?:[أإآ]|اليسع)/.test(name) ? 'ا' : normalize(name)[0];
}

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

  const pick = (scored) => {
    if (!scored.length) return null;
    const best = Math.min(...scored.map((x) => x.d));
    let top = scored.filter((x) => x.d === best);
    if (top.length > 1) {
      const fresh = top.filter((x) => !isUsed(x.e));
      if (fresh.length) top = fresh;
    }
    return top.length === 1 ? top[0].e : null;
  };

  // 2) typos in the same script
  const real = knownWords.has(key);
  const klen = Array.from(compact).length;
  const typos = [];
  for (const e of entries) {
    // People's names differ by one letter (سعيد / سعود), so they are never autocorrected.
    if (e.strict) continue;
    let d = Infinity;
    for (const k of formsOf(e).compact) {
      const n = Array.from(k).length;
      if (Math.abs(n - klen) > allowedTypos(n)) continue;
      if (real && stem(k) !== stem(compact)) continue;
      // Few people miss the first letter of a short word: a different one is a different word
      // (two swapped letters are still a slip).
      if (n <= 5 && k[0] !== compact[0] && !(k[0] === compact[1] && k[1] === compact[0])) continue;
      const x = lev(compact, k);
      if (x <= allowedTypos(n)) d = Math.min(d, x);
    }
    if (d < Infinity) typos.push({ e, d });
  }
  if (typos.length) return pick(typos);

  // 2b) a shortened long name ("الحاج متولي" for "عائلة الحاج متولي"): the typed words appear in
  //     a row inside one name, and are either two words or more, or most of that name's letters.
  const words = key.split(' ');
  const parts = [];
  for (const e of entries) {
    for (const k of formsOf(e).keys) {
      const kw = k.split(' ');
      if (kw.length <= words.length) continue;
      const at = kw.findIndex((_, i) => words.every((w, j) => kw[i + j] === w));
      if (at < 0) continue;
      if (words.length >= 2 || klen / k.replace(/ /g, '').length >= 0.6) { parts.push({ e, d: 0 }); break; }
    }
  }
  if (parts.length) return pick(parts);

  // 3) phonetic, across scripts only: English letters against Arabic names and the other way
  //    round. Vowels are dropped, so only an identical consonant skeleton counts, or one slip in
  //    a long one. (Arabic against Arabic is already covered by step 2.)
  //    Arabic typed by a player needs more than three consonants (فارسي sounded like French
  //    fries), unless it is also within three slips of a long Arabic name of that answer (تايتنك).
  const keyLatin = LATIN.test(key);
  const sk = keyLatin ? latinSkeleton(key) : arSkeleton(key);
  const slen = Array.from(sk).length;
  if (slen < 3 || real) return null;
  const sounds = [];
  for (const e of entries) {
    let d = Infinity;
    const f = formsOf(e);
    for (let i = 0; i < f.skel.length; i++) {
      if (f.latin[i] === keyLatin || f.keys[i].split(' ').length !== words.length) continue;
      const k = f.skel[i];
      const n = Array.from(k).length;
      if (n < 3) continue;
      // Three consonants say little on their own, so an opening vowel must be there on both sides.
      if (n === 3 && opensWithVowel(key) !== opensWithVowel(f.keys[i])) continue;
      const x = lev(sk, k);
      const near = () => f.compact.some((c, j) => !f.latin[j] && Array.from(c).length >= 7 && lev(compact, c) <= 3);
      if (keyLatin ? x === 0 || (x === 1 && Math.min(n, slen) >= 5) : x === 0 && (n >= 4 || near())) d = Math.min(d, x);
    }
    if (d < Infinity) sounds.push({ e, d });
  }
  return pick(sounds);
}
