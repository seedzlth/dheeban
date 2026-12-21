import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES } from '../src/content.js';
import { matchAnswer } from '../src/normalize.js';

const P = (id) => CATEGORIES.flatMap((c) => c.prompts).find((p) => p.id === id);
const hit = (id, text) => { const e = matchAnswer(text, P(id).entries); return e && e.names[0]; };

test('exact and normalized Arabic', () => {
  assert.equal(hit('geo-countries', 'السعوديه'), 'السعودية');
  assert.equal(hit('geo-capitals', 'ابو ظبي'), 'أبوظبي');
});

test('English answers', () => {
  assert.equal(hit('geo-countries', 'Japan'), 'اليابان');
  assert.equal(hit('geo-countries', 'egypt'), 'مصر');
  assert.equal(hit('animals-mammals', 'Lion'), 'أسد');
  assert.equal(hit('food-dishes', 'pizza'), 'بيتزا');
  assert.equal(hit('gen-football', 'messi'), 'ميسي');
  assert.equal(hit('geo-capitals', 'Amman'), 'عمّان');
  assert.equal(hit('geo-countries', 'Oman'), 'عمان');
});

test('autocorrect forgives real typos', () => {
  assert.equal(hit('geo-countries', 'البرازييل'), 'البرازيل');
  assert.equal(hit('geo-countries', 'Japn'), 'اليابان');
  assert.equal(hit('world-films', 'تايتنك'), 'تيتانيك');
  assert.equal(hit('geo-countries', 'Argantina'), 'الأرجنتين');
  assert.equal(hit('movies-series', 'الحاج متولي'), 'عائلة الحاج متولي');
});

test('English letters for Arabic-only answers (phonetic)', () => {
  assert.equal(hit('food-dishes', 'kabsa'), 'كبسة');
  assert.equal(hit('food-dishes', 'shawarma'), 'شاورما');
});

test('nonsense is still rejected', () => {
  assert.equal(hit('geo-countries', 'سيارة'), null);
  assert.equal(hit('geo-countries', 'xyz'), null);
  assert.equal(hit('animals-mammals', 'كمبيوتر'), null);
});

test('fuzzy prefers an answer not said yet', () => {
  const entries = P('geo-countries').entries;
  const used = new Set([matchAnswer('النمسا', entries).id]);
  const e = matchAnswer('النمسا', entries, used);
  assert.equal(e.names[0], 'النمسا'); // exact still wins (reported as duplicate)
});

test('typo limits: swapped letters count as one slip, unrelated words are rejected', () => {
  assert.equal(hit('food-dishes', 'بيرياني'), 'برياني');
  assert.equal(hit('geo-countries', 'Brazli'), 'البرازيل');
  assert.equal(hit('food-dishes', 'عادل إمام'), null);
  assert.equal(hit('food-dishes', 'Adidas'), null);
  assert.equal(hit('food-dishes', 'Careem'), null);
  assert.equal(hit('food-dishes', 'كرسي'), null);
});

test('a short word with a different first letter is another word, not a typo', () => {
  assert.equal(hit('gen-brands', 'غارا'), null); // not زارا
  assert.equal(hit('gen-brands', 'زاره'), 'زارا');
  assert.equal(hit('geo-countries', 'Japn'), 'اليابان');
});

test('a three-consonant sound match must also start the same way', () => {
  assert.equal(hit('food-dishes', 'Ethereum'), null); // not شاورما
  assert.equal(hit('food-dishes', 'kabsa'), 'كبسة');
});

test('an equally close match to two answers is not guessed', () => {
  // "الين" is one letter from both الصين and اليمن
  assert.equal(hit('geo-countries', 'الين'), null);
});

test('the whole bank stays unambiguous and rejects unrelated words', () => {
  const prompts = CATEGORIES.flatMap((c) => c.prompts);
  // Every answer is checked against its own topic; the unrelated words are a fixed sample of the
  // bank (every 9th answer), because all of them against every topic takes minutes.
  const names = [...new Set(prompts.flatMap((p) => p.entries.flatMap((e) => e.names)))].filter((_, i) => i % 9 === 0);
  let wrong = 0, total = 0;
  for (const p of prompts) {
    for (const e of p.entries) for (const n of e.names) assert.equal(matchAnswer(n, p.entries).id, e.id, `${p.id}: ${n}`);
    const own = new Set(p.entries.flatMap((e) => e.names));
    for (const w of names) {
      if (own.has(w)) continue;
      total++;
      if (matchAnswer(w, p.entries)) wrong++;
    }
  }
  assert.ok(wrong / total < 0.02, `unrelated words accepted: ${(100 * wrong / total).toFixed(2)}%`);
});
