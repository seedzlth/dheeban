// Offensive words kept out of nicknames (and so out of the public room list).
// Long, unambiguous words are caught anywhere in the name, even with spaces, dots or repeated
// letters in between; short ones only as a whole word, so ordinary words that merely contain
// the same letters (مكسيك، كسرى، Dickens) stay allowed.
import { normalizeAr } from './normalize.js';

const ANYWHERE = [
  'شرموط', 'قحبه', 'قحاب', 'منيوك', 'متناك', 'منيك', 'عاهره', 'لوطي', 'زبري', 'كسمك', 'كسختك', 'كسامك',
  'طيزك', 'ابنالكلب', 'يلعندينك', 'خنيث', 'مخنث', 'ديوث', 'نيكني', 'انيكك', 'نيكك',
  'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'asshole',
  'bastard', 'porn', 'penis', 'vagina', 'rapist', 'hitler',
];
const WHOLE_WORD = [
  'كس', 'زب', 'طيز', 'نيك', 'نيج', 'خول', 'قحب', 'عاهر', 'زق',
  'dick', 'cock', 'sex', 'fag', 'tits', 'rape', 'nazi', 'kys',
];

const squash = (s) => normalizeAr(s).replace(/\s+/g, '').replace(/(.)\1+/g, '$1');
const anywhere = ANYWHERE.map(squash);
const whole = new Set(WHOLE_WORD.map((w) => normalizeAr(w)));

export function isOffensive(text) {
  const norm = normalizeAr(text);
  if (!norm) return false;
  if (norm.split(' ').some((w) => whole.has(w) || whole.has(w.replace(/(.)\1+/g, '$1')))) return true;
  const flat = squash(text);
  return anywhere.some((w) => w && flat.includes(w));
}
