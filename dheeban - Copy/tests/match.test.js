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

test('an Arabic word is not matched to an English alias by sound', () => {
  assert.notEqual(hit('food-dishes', 'فارسي'), 'بطاطس مقلية');
  assert.equal(hit('kh-kashta', 'ملح'), 'ملح');
});

test('one name is never autocorrected into another', () => {
  assert.equal(hit('names-boys', 'سعيد'), 'سعيد');
  assert.equal(hit('names-boys', 'خلود'), null);
  assert.equal(hit('names-boys', 'أمجد'), 'أمجد');
  assert.equal(hit('names-girls', 'خلود'), 'خلود');
});

test('common Gulf answers are accepted', () => {
  const words = {
    'animals-mammals': 'بعير حاشي تيس عنز نعجة كبش خيل حية وزغ قطو ليث سبع',
    'animals-reptiles': 'حية وزغ',
    'names-boys': 'عوض مسفر عبدالرزاق مهدي عبدالحميد',
    'names-girls': 'حلا رهام أشواق نوال البتول أثير',
    'kh-cities': 'الشرقية عسير حفرالباطن خميس الدلم',
    'kh-kashta': 'قدور غاز دافور صحون مقلط شوزن ذبيحة',
    'food-spices': 'بهارات طحينة دقوس صلصة رانش ثومية',
    'food-restaurants': 'ريدان',
    'life-school': 'مرسام معلمه ابلة اختبارات واجبات صف',
    'life-kitchen': 'جدر قفشة مواعين',
    'life-car': 'تاير تواير دريشة ليتات',
    'music-arab': 'عبدالمجيد عبادي رابح',
    'music-world': 'تايلور جاستن',
    'games-video': 'جراند',
    'games-folk': 'باصرة',
  };
  const missing = Object.entries(words).flatMap(([id, list]) => list.split(' ').filter((w) => !hit(id, w)).map((w) => `${id}:${w}`));
  assert.deepEqual(missing, []);
  assert.ok(hit('food-restaurants', 'كي اف سي'));
  assert.ok(hit('music-arab', 'ابو نوره'));
});

test('there are many questions and each has many answers', () => {
  const all = CATEGORIES.flatMap((c) => c.prompts);
  assert.ok(all.length >= 110, `${all.length} questions`);
  assert.deepEqual(all.filter((p) => p.entries.length < 15).map((p) => `${p.id}:${p.entries.length}`), []);
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  assert.equal(new Set(all.map((p) => p.text)).size, all.length);
});

test('a letter question takes only answers that start with the letter', () => {
  assert.equal(hit('animals-mammals~ب', 'بقرة'), 'بقرة');
  assert.equal(hit('animals-mammals~ب', 'بعير'), 'بعير');
  assert.equal(hit('animals-mammals~ب', 'جمل'), null);
  assert.equal(hit('animals-mammals~ب', 'أسد'), null);
  assert.equal(hit('geo-arab', 'مصر'), 'مصر');
  assert.equal(hit('geo-arab', 'فرنسا'), null);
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

const allPrompts = CATEGORIES.flatMap((c) => c.prompts);
const has = (p, name) => p.entries.find((e) => e.names.includes(name));

test('letter questions: أ, إ at the start of a name are not the article', () => {
  for (const [id, name, other] of [['geo-countries', 'ألمانيا', 'م'], ['geo-countries', 'ألبانيا', 'ب'], ['names-boys', 'إلياس', 'ي']]) {
    assert.ok(has(P(`${id}~ا`), name), `${name} belongs under ا`);
    const wrong = P(`${id}~${other}`);
    assert.ok(!wrong || !has(wrong, name), `${name} is not under ${other}`);
  }
});

test('a real word is not taken for a different one', () => {
  assert.equal(hit('animals-mammals', 'كركدن'), 'وحيد القرن');
  assert.equal(hit('food-spices', 'فلفل اسمر'), 'فلفل أسود');
  assert.equal(hit('life-clothes', 'دبلة'), 'خاتم');
  assert.equal(hit('food-dishes', 'رمان'), null); // not رامن
  assert.equal(hit('geo-countries', 'جزار'), null); // not الجزائر
});

test('ordinary spelling variants are still accepted', () => {
  const found = (name) => allPrompts.filter((p) => has(p, name));
  for (const [typed, listed] of [['سليق', 'ساليق'], ['يانسون', 'ينسون'], ['ميندي', 'مندي'], ['مريمية', 'ميرمية']]) {
    for (const p of found(listed)) assert.ok(matchAnswer(typed, p.entries), `${typed} in ${p.id}`);
  }
});

test('two words for one thing count once', () => {
  for (const [a, b] of [['أفعى', 'حنش'], ['سحلية', 'عظاءة'], ['مقلمة', 'محفظة أقلام'], ['كسر عضم', 'كسر عظم'], ['كريكيت', 'كريكت']]) {
    const both = allPrompts.filter((p) => has(p, a) && has(p, b));
    assert.ok(both.length, `${a} and ${b} are listed together somewhere`);
    for (const p of both) assert.equal(has(p, a).id, has(p, b).id, `${a} / ${b} in ${p.id}`);
  }
});
