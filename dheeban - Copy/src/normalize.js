const TASHKEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ALEF_FORMS = /[\u0622\u0623\u0625\u0671]/g;

export function normalizeAr(input) {
  let s = String(input ?? '').normalize('NFKC').toLowerCase();
  s = s
    .replace(TASHKEEL, '')
    .replace(TATWEEL, '')
    .replace(ALEF_FORMS, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map(stripArticle)
    .join(' ');
}

function stripArticle(word) {
  if (word === '\u0627\u0644\u0644\u0647') return word; // الله stays whole
  if (word.startsWith('\u0627\u0644') && word.length - 2 >= 2) return word.slice(2);
  return word;
}

const cache = new WeakMap();

function namesOf(entry) {
  let n = cache.get(entry);
  if (!n) {
    n = entry.names.map(normalizeAr);
    cache.set(entry, n);
  }
  return n;
}

export function matchAnswer(input, entries) {
  const key = normalizeAr(input);
  if (!key) return null;
  for (const e of entries) {
    if (namesOf(e).includes(key)) return e;
  }
  return null;
}
