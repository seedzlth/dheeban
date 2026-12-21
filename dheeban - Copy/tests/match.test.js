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

test('autocorrect about 50%', () => {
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
