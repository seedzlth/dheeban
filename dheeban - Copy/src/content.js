// Line format: اسم|بديل|English:درجة_الندرة:المنطقة
// tier 1 = شائع (10 نقاط) · 2 = متوسط (20) · 3 = نادر (35)
// Several raw banks can feed one prompt; the same answer appearing twice is merged.
// English names from english.js are attached to each answer.

import { normalizeAr, initialOf, knownWords } from './normalize.js';
import { SAME, ALSO } from './synonyms.js';
import * as more from './content-more.js';
import * as glob from './content-global.js';
import * as extra from './content-extra.js';
import * as topics from './content-topics.js';
import { EN } from './english.js';

// The same names come up in many places while the questions are built: each is normalised once.
const normalised = new Map();
function norm(name) {
  let key = normalised.get(name);
  if (key === undefined) normalised.set(name, (key = normalizeAr(name)));
  return key;
}

const enMap = new Map();
for (const line of EN.split('\n')) {
  const i = line.indexOf('=');
  if (i < 1) continue;
  const left = line.slice(0, i).trim();
  const c = left.indexOf(':');
  const scope = c > 0 ? left.slice(0, c) : '';
  const key = norm(c > 0 ? left.slice(c + 1) : left);
  const k = scope ? `${scope}:${key}` : key;
  enMap.set(k, [...(enMap.get(k) || []), ...line.slice(i + 1).split('|').map((x) => x.trim()).filter(Boolean)]);
}

function prompt(id, text, ...raws) {
  const entries = [];
  const owner = new Map(); // normalized name -> entry
  for (const line of raws.join('\n').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const [names, tier, region] = line.split(':');
    const list = names.split('|').map((n) => n.trim()).filter(Boolean);
    const own = list.map(norm);
    const en = own.map((k) => enMap.get(`${id}:${k}`)).find(Boolean) || own.map((k) => enMap.get(k)).find(Boolean);
    if (en) list.push(...en);
    const keys = list.map(norm);
    let e = keys.map((k) => owner.get(k)).find(Boolean);
    if (!e) {
      e = { id: `${id}-${entries.length}`, names: [], tier: Number(tier) || 2, region };
      entries.push(e);
    }
    list.forEach((n, j) => {
      const k = keys[j];
      if (!k || owner.has(k)) return;
      owner.set(k, e);
      e.names.push(n);
    });
  }
  return { id, text, entries };
}

const series = `
طاش ما طاش|طاش:1:خليجي
سيلفي:1:خليجي
العاصوف:2:خليجي
أم هارون:2:خليجي
ليالي الحلمية:1:مصري
رأفت الهجان:1:مصري
الكبير أوي:1:مصري
عائلة الحاج متولي:2:مصري
لن أعيش في جلباب أبي:2:مصري
يوميات ونيس:2:مصري
الأسطورة:2:مصري
الاختيار:2:مصري
أرابيسك:2:مصري
كلبش:2:مصري
بوابة الحلواني:3:مصري
المال والبنين:3:مصري
الشهد والدموع:3:مصري
زيزينيا:3:مصري
ضمير أبلة حكمت:3:مصري
حديث الصباح والمساء:3:مصري
الراية البيضا:3:مصري
جراند أوتيل:3:مصري
الجماعة:3:مصري
باب الحارة:1:شامي
التغريبة الفلسطينية:1:شامي
الزير سالم:1:شامي
الهيبة:1:شامي
مرايا:2:شامي
ضيعة ضايعة:2:شامي
أيام شامية:2:شامي
بقعة ضوء:2:شامي
عصي الدمع:3:شامي
كسر عضم:3:شامي
ولادة من الخاصرة:3:شامي
سنعود بعد قليل:3:شامي
حمام القيشاني:3:شامي
شوفلي حل:2:مغاربي
نسيبتي العزيزة:2:مغاربي
أولاد مفيدة:3:مغاربي
نوبة:3:مغاربي
`;

const films = `
الرسالة:1:عام
عمارة يعقوبيان:1:مصري
الإرهاب والكباب:1:مصري
اللمبي:1:مصري
إسماعيلية رايح جاي:1:مصري
صعيدي في الجامعة الأمريكية|صعيدي:1:مصري
كفرناحوم:1:شامي
وجدة:1:خليجي
همام في أمستردام:2:مصري
الجزيرة:2:مصري
أبي فوق الشجرة:2:مصري
غزل البنات:2:مصري
رد قلبي:2:مصري
الناصر صلاح الدين:2:مصري
المومياء:2:مصري
باب الحديد:2:مصري
الأرض:2:مصري
الكيت كات:2:مصري
طيور الظلام:2:مصري
عمر:2:شامي
سكر بنات:2:شامي
بركة يقابل بركة:2:خليجي
معركة الجزائر:2:مغاربي
هي فوضى:3:مصري
شباب امرأة:3:مصري
إسكندرية ليه:3:مصري
الزوجة الثانية:3:مصري
بين القصرين:3:مصري
دعاء الكروان:3:مصري
أحلام هند وكاميليا:3:مصري
البيضة والحجر:3:مصري
نحن لا نزرع الشوك:3:مصري
الجنة الآن:3:شامي
يد إلهية:3:شامي
بيروت الغربية:3:شامي
وقائع سنين الجمر:3:مغاربي
علي زاوا:3:مغاربي
كازا نيغرا|كازانيغرا:3:مغاربي
حلق الوادي:3:مغاربي
صمت القصور:3:مغاربي
عمر قتلاتو الرجلة:3:مغاربي
`;

const actors = `
عادل إمام:1:مصري
أحمد حلمي:1:مصري
محمد هنيدي:1:مصري
أحمد زكي:1:مصري
محمد رمضان:1:مصري
فاتن حمامة:1:مصري
سعاد حسني:1:مصري
عمر الشريف:1:مصري
يسرا:1:مصري
ناصر القصبي:1:خليجي
عبد الله السدحان:1:خليجي
حياة الفهد:1:خليجي
تيم حسن:1:شامي
دريد لحام:1:شامي
يحيى الفخراني:2:مصري
نور الشريف:2:مصري
محمود عبد العزيز:2:مصري
منى زكي:2:مصري
ليلى علوي:2:مصري
إلهام شاهين:2:مصري
ياسمين عبد العزيز:2:مصري
أحمد السقا:2:مصري
كريم عبد العزيز:2:مصري
أحمد مكي:2:مصري
أمير كرارة:2:مصري
إسماعيل ياسين:2:مصري
هند صبري:2:مغاربي
جمال سليمان:2:شامي
عباس النوري:2:شامي
ياسر العظمة:2:شامي
قصي خولي:2:شامي
سيرين عبد النور:2:شامي
نادين نجيم:2:شامي
سعاد عبد الله:2:خليجي
عبد الحسين عبد الرضا:2:خليجي
داود حسين:2:خليجي
ظافر العابدين:3:مغاربي
درة:3:مغاربي
غانم الصالح:3:خليجي
منى واصف:3:شامي
بسام كوسا:3:شامي
سلافة معمار:3:شامي
محمود المليجي:3:مصري
زكي رستم:3:مصري
سناء جميل:3:مصري
ميرفت أمين:3:مصري
نادية الجندي:3:مصري
نبيلة عبيد:3:مصري
حسين فهمي:3:مصري
عبد المنعم مدبولي:3:مصري
`;

const dishes = `
كبسة:1:خليجي
مندي:1:خليجي
سمبوسة:1:عام
كشري:1:مصري
ملوخية:1:مصري
فول:1:مصري
فلافل|طعمية:1:عام
فتة:1:مصري
محشي:1:مصري
منسف:1:شامي
مقلوبة:1:شامي
كبة:1:شامي
شاورما:1:شامي
حمص:1:شامي
فتوش:1:شامي
تبولة:1:شامي
ورق عنب|ورق دوالي:1:شامي
كسكس:1:مغاربي
طاجين:1:مغاربي
عدس:1:عام
مظبي:2:خليجي
جريش:2:خليجي
مرقوق:2:خليجي
هريس:2:خليجي
ساليق:2:خليجي
مطبق:2:خليجي
عصيدة:2:خليجي
حمام محشي:2:مصري
مسقعة:2:مصري
حواوشي:2:مصري
مجدرة:2:شامي
مسخن:2:شامي
لحم بعجين:2:شامي
بسطيلة|بستيلة:2:مغاربي
حريرة:2:مغاربي
بريك:2:مغاربي
باميا:2:عام
مطازيز:3:خليجي
قرصان:3:خليجي
كوارع:3:مصري
مفتول:3:شامي
رفيسة:3:مغاربي
شخشوخة:3:مغاربي
لبلابي:3:مغاربي
`;

const sweets = `
كنافة|كنافة نابلسية:1:شامي
بقلاوة:1:شامي
بسبوسة|هريسة|نمورة:1:عام
قطايف:1:عام
أم علي:1:مصري
لقيمات|لقمة القاضي:1:خليجي
مهلبية:1:عام
رز بلبن|أرز بلبن|أرز بالحليب:1:مصري
معمول:1:شامي
حلاوة طحينية:1:عام
حلاوة الجبن:2:شامي
قراقيش:2:خليجي
خبيصة:2:خليجي
حلوى عمانية:2:خليجي
مشبك:2:خليجي
كليجا:2:خليجي
عوامة:2:مصري
زلابية:2:عام
غريبة:2:عام
كعك العيد|كحك العيد:2:عام
بيتي فور:2:مصري
ملبن:2:عام
راحة الحلقوم|حلقوم:2:عام
عيش السرايا:2:مصري
بلح الشام:2:مصري
مقروض:2:مغاربي
كعب الغزال:2:مغاربي
شباكية:3:مغاربي
سلو:3:مغاربي
كلاج:3:شامي
شعيبيات:3:شامي
بلورية:3:شامي
رواني:3:مصري
`;

const drinks = `
قهوة عربية|قهوة سعودية|قهوة:1:خليجي
قهوة تركية:1:عام
شاي بالنعناع|شاي نعناع:1:مغاربي
شاي كرك|كرك:1:خليجي
شاي بالحليب:1:عام
شاي:1:عام
ينسون:1:عام
عرق سوس:1:مصري
تمر هندي:1:مصري
كركديه:1:مصري
قمر الدين:1:شامي
عصير ليمون بالنعناع|ليمون بالنعناع:1:شامي
عصير مانجو:1:عام
عصير فراولة:1:عام
عصير برتقال:1:عام
لبن:1:عام
شاي عدني:2:خليجي
قرفة:2:عام
زنجبيل:2:عام
سحلب:2:شامي
جلاب:2:شامي
لبن عيران|عيران:2:عام
عصير قصب:2:مصري
عصير جوافة:2:مصري
سوبيا:2:خليجي
فيمتو:2:خليجي
شاي أخضر:2:عام
حليب الإبل|حليب ناقة:2:خليجي
حلبة:3:مصري
خروب:3:شامي
شراب اللوز|حليب اللوز:3:عام
قهوة بيضاء:3:شامي
ماء الورد:3:عام
ماء الزهر:3:عام
شاي بالزعفران:3:خليجي
ماء الشعير:3:عام
`;

const mammals = `
ذئب عربي|ذئب:1:خليجي
مها عربي|مها:1:خليجي
جمل:1:عام
ظبي:1:خليجي
غزال:1:عام
نمر عربي:1:خليجي
ثعلب:1:عام
قنفذ:1:عام
حصان عربي|حصان|فرس:1:عام
حمار:1:عام
ماعز:1:عام
خروف|غنم|ضأن:1:عام
بقرة:1:عام
ناقة:2:عام
ريم:2:خليجي
وعل:2:خليجي
فهد:2:عام
ضبع:2:عام
فنك:2:عام
وشق:2:عام
ابن آوى|واوي:2:عام
أرنب بري|أرنب:2:عام
جربوع:2:عام
جاموس:2:مصري
خفاش:2:عام
خنزير بري:2:عام
سلوقي|كلب سلوقي:2:عام
قط الرمل:3:عام
غرير:3:عام
قرد المكاك|مكاك:3:مغاربي
أسد الأطلس:3:مغاربي
`;

const birds = `
صقر:1:خليجي
شاهين:1:خليجي
عقاب:1:عام
نسر:1:عام
بومة:1:عام
غراب:1:عام
هدهد:1:عام
حمامة|حمام:1:عام
عصفور:1:عام
بلبل:1:عام
ببغاء:1:عام
نعامة:1:عام
كناري:1:عام
ديك:1:عام
بطة:1:عام
حر:2:خليجي
باز:2:عام
حدأة:2:عام
يمامة:2:عام
طاووس:2:عام
حبارى:2:خليجي
قطا:2:عام
سمان:2:عام
حجل:2:عام
كروان:2:عام
نورس:2:عام
بجع:2:عام
نحام|فلامنجو:2:عام
لقلق:2:عام
شحرور:2:عام
عندليب:2:عام
سنونو|سنونة:2:عام
وكري:3:خليجي
مالك الحزين:3:عام
أبو منجل:3:عام
صرد:3:عام
قبرة:3:عام
حسون:3:عام
نقار الخشب:3:عام
`;

const reptiles = `
ضب:1:خليجي
حرباء:1:عام
سحلية:1:عام
عقرب:1:عام
أفعى:1:عام
ثعبان:1:عام
سلحفاة:1:عام
خنفساء:1:عام
نملة:1:عام
عنكبوت:1:عام
نحلة:1:عام
صرصور:1:عام
فراشة:1:عام
ذبابة:1:عام
بعوضة:1:عام
ورل:2:خليجي
برص|أبو بريص:2:عام
كوبرا|ناشر:2:عام
جراد:2:عام
دبور:2:عام
تمساح:2:مصري
أفعى القرن:3:عام
حنش:3:عام
أم أربع وأربعين:3:عام
جعران:3:عام
رتيلاء:3:عام
يعسوب:3:عام
عظاءة:3:عام
سقنقور:3:عام
`;

const sea = `
هامور:1:خليجي
ربيان|روبيان|جمبري:1:عام
قرش:1:عام
دلفين:1:عام
أخطبوط:1:عام
تونة:1:عام
ساردين:1:عام
حوت:1:عام
سبيطي:2:خليجي
شعري:2:خليجي
كنعد:2:خليجي
صافي:2:خليجي
زبيدي:2:خليجي
قبقب:2:خليجي
حبار:2:عام
سلطعون|سرطان البحر:2:عام
كركند:2:عام
أبو سيف:2:عام
سلحفاة خضراء:2:عام
سمكة المهرج:2:عام
قنديل البحر:2:عام
نجم البحر:2:عام
محار:2:عام
مرجان:2:عام
ميد:3:خليجي
بياض:3:خليجي
سلحفاة منقار الصقر:3:عام
قرش الحوت:3:عام
أطوم:3:عام
سمكة الببغاء:3:عام
قنفذ البحر:3:عام
نفاخ|سمكة النفاخ:3:عام
`;

const cities = `
الرياض:1:خليجي
جدة:1:خليجي
مكة المكرمة|مكة:1:خليجي
المدينة المنورة|المدينة:1:خليجي
الدوحة:1:خليجي
أبوظبي:1:خليجي
دبي:1:خليجي
الكويت:1:خليجي
المنامة:1:خليجي
مسقط:1:خليجي
صنعاء:1:خليجي
عدن:1:خليجي
القاهرة:1:مصري
الإسكندرية:1:مصري
دمشق:1:شامي
حلب:1:شامي
بيروت:1:شامي
عمان:1:شامي
القدس:1:شامي
غزة:1:شامي
بغداد:1:عام
الرباط:1:مغاربي
الدار البيضاء:1:مغاربي
مراكش:1:مغاربي
تونس:1:مغاربي
الجزائر:1:مغاربي
الخرطوم:1:عام
الدمام:2:خليجي
الطائف:2:خليجي
أبها:2:خليجي
تبوك:2:خليجي
الشارقة:2:خليجي
صلالة:2:خليجي
الأقصر:2:مصري
أسوان:2:مصري
بورسعيد:2:مصري
حمص:2:شامي
اللاذقية:2:شامي
العقبة:2:شامي
رام الله:2:شامي
نابلس:2:شامي
البصرة:2:عام
الموصل:2:عام
فاس:2:مغاربي
طنجة:2:مغاربي
سوسة:2:مغاربي
وهران:2:مغاربي
بنغازي:2:مغاربي
طرابلس:2:مغاربي
نواكشوط:2:مغاربي
مقديشو:2:عام
حائل:3:خليجي
نجران:3:خليجي
الإسماعيلية:3:مصري
صيدا:3:شامي
صور:3:شامي
أربيل:3:عام
شفشاون:3:مغاربي
صفاقس:3:مغاربي
القيروان:3:مغاربي
قسنطينة:3:مغاربي
جيبوتي:3:عام
موروني:3:عام
`;

const landmarks = `
برج خليفة:1:خليجي
الأهرامات|أهرامات الجيزة|الاهرام:1:مصري
أبو الهول:1:مصري
برج العرب:1:خليجي
العلا:1:خليجي
البتراء:1:شامي
تدمر:1:شامي
معبد الكرنك|الكرنك:1:مصري
قرطاج:1:مغاربي
مسجد الحسن الثاني:1:مغاربي
مسجد الشيخ زايد|جامع الشيخ زايد:1:خليجي
قلعة صلاح الدين|القلعة:1:مصري
مكتبة الإسكندرية:1:مصري
برج المملكة:2:خليجي
برج الفيصلية:2:خليجي
مدائن صالح|الحجر:2:خليجي
سقطرى|جزيرة سقطرى:2:خليجي
قصر المصمك:2:خليجي
حي الطريف|الدرعية:2:خليجي
متحف اللوفر أبوظبي|لوفر أبوظبي:2:خليجي
جسر الملك فهد:2:خليجي
نافورة الملك فهد:2:خليجي
وادي رم:2:شامي
قلعة حلب:2:شامي
الجامع الأموي:2:شامي
قلعة بعلبك|بعلبك:2:شامي
صخرة الروشة|الروشة:2:شامي
مغارة جعيتا|جعيتا:2:شامي
وادي الملوك:2:مصري
معبد أبو سمبل|أبو سمبل:2:مصري
قلعة قايتباي:2:مصري
خان الخليلي:2:مصري
ميدان التحرير:2:مصري
ساحة جامع الفنا:2:مغاربي
جزيرة فرسان:3:خليجي
سد مأرب:3:خليجي
شبام حضرموت:3:خليجي
قلعة الكرك:3:شامي
باب العامود:3:شامي
معبد فيلة|جزيرة فيلة:3:مصري
مدرج الجم:3:مغاربي
ملوية سامراء:3:عام
`;

const writers = `
المتنبي:1:عام
أحمد شوقي:1:مصري
نزار قباني:1:شامي
محمود درويش:1:شامي
نجيب محفوظ:1:مصري
جبران خليل جبران:1:شامي
طه حسين:1:مصري
ابن خلدون:1:مغاربي
ابن رشد:1:مغاربي
ابن بطوطة:1:مغاربي
أبو القاسم الشابي:2:مغاربي
امرؤ القيس:2:عام
عنترة بن شداد:2:عام
الخنساء:2:عام
أبو نواس:2:عام
أبو العلاء المعري:2:شامي
بدر شاكر السياب:2:عام
غسان كنفاني:2:شامي
إحسان عبد القدوس:2:مصري
توفيق الحكيم:2:مصري
الطيب صالح:2:عام
أحلام مستغانمي:2:مغاربي
غازي القصيبي:2:خليجي
أحمد مطر:2:عام
أدونيس:2:شامي
علاء الأسواني:2:مصري
الجاحظ:2:عام
نازك الملائكة:3:عام
يوسف إدريس:3:مصري
عبد الرحمن منيف:3:عام
عبد الرحمن الأبنودي:3:مصري
سميح القاسم:3:شامي
مظفر النواب:3:عام
فدوى طوقان:3:شامي
محمد الماغوط:3:شامي
ابن زيدون:3:مغاربي
ولادة بنت المستكفي:3:مغاربي
عباس محمود العقاد:3:مصري
مصطفى لطفي المنفلوطي:3:مصري
ميخائيل نعيمة:3:شامي
حنا مينه:3:شامي
محمد شكري:3:مغاربي
الطاهر بن جلون:3:مغاربي
رضوى عاشور:3:مصري
تركي الحمد:3:خليجي
`;

const items = `
دلة:1:خليجي
فنجان:1:عام
مبخرة|مجمر:1:خليجي
عود:1:خليجي
بخور:1:خليجي
سجادة:1:عام
سبحة|مسبحة:1:عام
مخدة|وسادة:1:عام
براد شاي|براد:1:عام
قدر:1:عام
صينية:1:عام
صحن:1:عام
شماغ:1:خليجي
غترة:1:خليجي
عقال:1:خليجي
ثوب:1:خليجي
عباءة:1:خليجي
فانوس:1:مصري
ركوة:2:عام
كانون:2:شامي
بشت:2:خليجي
طاقية:2:عام
طربوش:2:مصري
جلابية:2:مصري
قفطان:2:مغاربي
حصيرة:2:عام
سفرة:2:عام
إبريق:2:عام
مفرش:2:عام
قفة|سلة:2:عام
جرة|زير:2:مصري
مرش:3:خليجي
مهباج|نجر:3:خليجي
مهراس:3:عام
مداس:3:عام
`;

export const CATEGORIES = [
  {
    id: 'food',
    title: 'الأكل والمشروبات',
    prompts: [
      prompt('food-dishes', 'اذكر أكلة من أي مطبخ في العالم', glob.worldDishes, dishes, glob.worldSweets, sweets),
      prompt('food-sweets', 'اذكر حلى أو حلوى', glob.worldSweets, sweets),
      prompt('food-drinks', 'اذكر مشروباً', glob.worldDrinks, drinks),
      prompt('food-fruits', 'اذكر فاكهة أو خضار', glob.fruitsVeg),
      prompt('food-spices', 'اذكر بهارات أو صوص أو منكّه', extra.spices, extra.gulfSpices),
      prompt('food-restaurants', 'اذكر مطعماً أو كوفي مشهور', extra.restaurants, extra.gulfRestaurants),
    ],
  },
  {
    id: 'animals',
    title: 'الحيوانات والنباتات',
    prompts: [
      prompt('animals-mammals', 'اذكر أي حيوان', glob.worldAnimals, mammals, extra.moreAnimals, birds, glob.worldBirds, reptiles, glob.worldBugs, sea, glob.worldSea, extra.gulfAnimals, extra.gulfReptiles),
      prompt('animals-birds', 'اذكر طائراً', birds, glob.worldBirds),
      prompt('animals-reptiles', 'اذكر زاحفاً أو حشرة أو برمائياً', reptiles, glob.worldBugs, extra.gulfReptiles),
      prompt('animals-sea', 'اذكر كائناً بحرياً', sea, glob.worldSea),
      prompt('animals-plants', 'اذكر نباتاً أو زهرة أو شجرة', extra.plants, glob.fruitsVeg),
    ],
  },
  {
    id: 'geo',
    title: 'الجغرافيا',
    prompts: [
      prompt('geo-countries', 'اذكر دولة من دول العالم', more.countries, glob.moreCountries),
      prompt('geo-capitals', 'اذكر عاصمة دولة', more.capitals, glob.moreCapitals),
      prompt('geo-nature', 'اذكر نهراً أو بحراً أو محيطاً أو جبلاً أو صحراء', more.nature),
      prompt('geo-cities', 'اذكر مدينة في العالم', more.worldCities, cities, more.capitals, glob.moreCapitals, extra.saudiCities),
      prompt('geo-landmarks', 'اذكر معلماً سياحياً أو أثرياً في العالم', glob.worldLandmarks, landmarks),
    ],
  },
  {
    id: 'culture',
    title: 'ثقافة عامة',
    prompts: [
      prompt('culture-people', 'اذكر شخصية مشهورة: عالم أو مخترع أو أديب أو قائد تاريخي', glob.famousPeople, writers),
      prompt('culture-items', 'اذكر شيئاً تجده في البيت', glob.houseItems, items, extra.moreItems, extra.kitchen),
      prompt('culture-jobs', 'اذكر مهنة أو وظيفة', glob.jobs, extra.moreJobs),
      prompt('culture-body', 'اذكر عضواً أو جزءاً من جسم الإنسان', glob.bodyParts, extra.moreBody),
      prompt('culture-languages', 'اذكر لغة', glob.languages, extra.moreLanguages),
      prompt('culture-instruments', 'اذكر آلة موسيقية', glob.instruments, extra.moreInstruments),
      prompt('culture-currencies', 'اذكر عملة', extra.currencies),
    ],
  },
  {
    id: 'general',
    title: 'رياضة وتقنية وماركات',
    prompts: [
      prompt('gen-sports', 'اذكر رياضة', glob.sports, extra.moreSports),
      prompt('gen-football', 'اذكر لاعب كرة قدم مشهوراً', more.footballers, extra.moreFootballers),
      prompt('gen-clubs', 'اذكر نادياً أو منتخباً في كرة القدم', more.clubs, extra.moreClubs),
      prompt('gen-cars', 'اذكر ماركة سيارات', more.cars),
      prompt('gen-brands', 'اذكر ماركة أو علامة تجارية مشهورة', glob.brands, extra.moreBrands, extra.restaurants, more.cars, more.tech, extra.moreTech),
      prompt('gen-tech', 'اذكر تطبيقاً أو شركة تقنية أو لعبة إلكترونية', more.tech, extra.moreTech, extra.videoGames),
      prompt('gen-science', 'اذكر كوكباً أو عنصراً كيميائياً', more.science),
    ],
  },
  {
    id: 'world',
    title: 'أفلام ومسلسلات عالمية',
    prompts: [
      prompt('world-films', 'اذكر فيلماً أجنبياً مشهوراً', more.worldFilms, extra.moreFilms),
      prompt('world-series', 'اذكر مسلسلاً أجنبياً', more.worldSeries, extra.moreSeries),
      prompt('world-turkish', 'اذكر مسلسلاً تركياً أو كورياً', more.turkishKorean),
      prompt('world-cartoons', 'اذكر شخصية كرتونية أو أنمي', more.cartoons, extra.moreCartoons),
      prompt('world-actors', 'اذكر ممثلاً أو ممثلة عالمية', more.worldActors, extra.moreActors),
    ],
  },
  {
    id: 'movies',
    title: 'أفلام ومسلسلات عربية',
    prompts: [
      prompt('movies-series', 'اذكر مسلسلاً عربياً', series, extra.moreArabSeries),
      prompt('movies-films', 'اذكر فيلماً عربياً', films),
      prompt('movies-actors', 'اذكر ممثلاً أو ممثلة عربية', actors),
    ],
  },
  {
    id: 'khaleej',
    title: 'سعودي وخليجي',
    prompts: [
      prompt('kh-cities', 'اذكر مدينة أو محافظة سعودية', extra.saudiCities, extra.gulfCities),
      prompt('kh-kashta', 'اذكر شيئاً تاخذه معك للبر', extra.kashta, extra.gulfKashta),
      prompt('kh-players', 'اذكر لاعباً لعب في الدوري السعودي', extra.saudiPlayers),
    ],
  },
  {
    id: 'names',
    title: 'أسماء',
    prompts: [
      prompt('names-boys', 'اذكر اسم ولد', extra.boyNames, extra.gulfBoys, extra.saudiBoys, extra.moreBoysList),
      prompt('names-girls', 'اذكر اسم بنت', extra.girlNames, extra.gulfGirls, extra.saudiGirls),
    ],
  },
  {
    id: 'life',
    title: 'حياتنا اليومية',
    prompts: [
      prompt('life-clothes', 'اذكر شيئاً تلبسه', extra.clothes),
      prompt('life-school', 'اذكر شيئاً تلقاه في المدرسة', extra.school, extra.gulfSchool),
      prompt('life-kitchen', 'اذكر شيئاً تلقاه في المطبخ', extra.kitchen, extra.gulfKitchen),
      prompt('life-car', 'اذكر شيئاً في السيارة', extra.carParts, extra.gulfCar),
      prompt('life-hospital', 'اذكر شيئاً تلقاه في المستشفى', extra.hospital),
      prompt('life-transport', 'اذكر وسيلة نقل', extra.transport),
      prompt('life-colors', 'اذكر لوناً', extra.colors),
    ],
  },
  {
    id: 'music',
    title: 'فن وغناء',
    prompts: [
      prompt('music-arab', 'اذكر مطرباً أو مطربة عربية', extra.singers, extra.gulfSingers),
      prompt('music-world', 'اذكر مغنياً أو فرقة أجنبية', extra.worldSingers, extra.gulfWorldSingers),
    ],
  },
  {
    id: 'games',
    title: 'ألعاب وأبطال',
    prompts: [
      prompt('games-video', 'اذكر لعبة فيديو أو جوال', extra.videoGames, extra.gulfGames),
      prompt('games-folk', 'اذكر لعبة ورق أو طاولة أو لعبة شعبية', extra.folkGames, extra.gulfCards),
      prompt('games-heroes', 'اذكر بطلاً خارقاً أو شريراً', extra.heroes),
    ],
  },
  {
    id: 'occasions',
    title: 'أماكن ومناسبات',
    prompts: [
      prompt('oc-grocery', 'اذكر شيئاً تلقاه في البقالة', topics.grocery),
      prompt('oc-bedroom', 'اذكر شيئاً تلقاه في غرفة النوم', topics.bedroom),
      prompt('oc-bathroom', 'اذكر شيئاً تلقاه في الحمام', topics.bathroom),
      prompt('oc-airport', 'اذكر شيئاً تشوفه في المطار', topics.airport),
      prompt('oc-mall', 'اذكر شيئاً تلقاه في المول', topics.mall),
      prompt('oc-stadium', 'اذكر شيئاً تشوفه في الملعب', topics.stadium),
      prompt('oc-sea', 'اذكر شيئاً تلقاه في البحر', topics.sea),
      prompt('oc-sky', 'اذكر شيئاً تشوفه في السماء', topics.sky),
      prompt('oc-travel', 'اذكر شيئاً تاخذه معك في السفر', topics.travel),
      prompt('oc-wedding', 'اذكر شيئاً تشوفه في العرس', topics.wedding),
      prompt('oc-eid', 'اذكر شيئاً يذكرك بالعيد', topics.eid),
      prompt('oc-ramadan', 'اذكر شيئاً يذكرك برمضان', topics.ramadan),
    ],
  },
  {
    id: 'people',
    title: 'ناس وهوايات',
    prompts: [
      prompt('pp-traits', 'اذكر صفة حلوة في الإنسان', topics.traits),
      prompt('pp-feelings', 'اذكر شعوراً أو إحساساً', topics.feelings),
      prompt('pp-hobbies', 'اذكر هواية', topics.hobbies),
      prompt('pp-tools', 'اذكر أداة أو عدة شغل', topics.tools),
      prompt('pp-gulffood', 'اذكر أكلة شعبية خليجية', topics.gulfFood),
    ],
  },
];

// Names are matched as typed: see matchAnswer.
for (const p of CATEGORIES.find((c) => c.id === 'names').prompts) for (const e of p.entries) e.strict = true;

// ---------- one answer per thing ----------
const lines = (text) => text.trim().split('\n').map((l) => l.split('،'));
const groupOf = new Map(); // normalized word -> its line in SAME
lines(SAME).forEach((words, i) => words.forEach((w) => groupOf.set(norm(w), i)));
const also = lines(ALSO).map(([word, ...others]) => [norm(word), others]);

// Merges the entries of a question that say the same thing, and adds the other spellings.
function tidy(p, merge) {
  const kept = new Map(); // line in SAME -> entry
  const owned = new Set();
  p.entries = p.entries.filter((e) => {
    const keys = e.names.map(norm);
    keys.forEach((k) => owned.add(k));
    const group = merge ? keys.map((k) => groupOf.get(k)).find((g) => g !== undefined) : undefined;
    if (group === undefined) return true;
    const first = kept.get(group);
    if (!first) { kept.set(group, e); return true; }
    first.names.push(...e.names);
    first.tier = Math.min(first.tier, e.tier);
    return false;
  });
  for (const [word, others] of also) {
    const extra = others.filter((o) => !owned.has(norm(o)));
    if (!extra.length || !owned.has(word)) continue;
    p.entries.find((e) => e.names.some((n) => norm(n) === word)).names.push(...extra);
  }
  for (const e of p.entries) for (const n of e.names) knownWords.add(norm(n));
}
// Different people's names are different answers.
for (const c of CATEGORIES) for (const p of c.prompts) tidy(p, c.id !== 'names');

// ---------- questions built from the banks above ----------
const find = (id) => CATEGORIES.flatMap((c) => c.prompts).find((p) => p.id === id);

// Countries by part of the world.
const region = (id, text, list) => {
  const wanted = new Set(list.split('،').map((n) => norm(n)));
  const from = find(id.startsWith('cap-') ? 'geo-capitals' : 'geo-countries');
  return { id, text, entries: from.entries.filter((e) => e.names.some((n) => wanted.has(norm(n)))) };
};
find('geo-countries') && CATEGORIES.find((c) => c.id === 'geo').prompts.push(
  region('geo-arab', 'اذكر دولة عربية', 'السعودية،الإمارات،الكويت،قطر،البحرين،عمان،مصر،السودان،العراق،سوريا،الأردن،لبنان،فلسطين،اليمن،المغرب،الجزائر،تونس،ليبيا،موريتانيا،الصومال،جيبوتي،جزر القمر'),
  region('geo-asia', 'اذكر دولة في قارة آسيا', 'السعودية،الإمارات،الكويت،قطر،البحرين،عمان،العراق،سوريا،الأردن،لبنان،فلسطين،اليمن،تركيا،إيران،باكستان،الهند،الصين،اليابان،كوريا الجنوبية،كوريا الشمالية،إندونيسيا،ماليزيا،تايلاند،فيتنام،الفلبين،سنغافورة،بنغلاديش،أفغانستان،نيبال،سريلانكا،كازاخستان،منغوليا،أوزبكستان،تركمانستان،قيرغيزستان،طاجيكستان،أذربيجان،أرمينيا،جورجيا،ميانمار،كمبوديا،لاوس،بوتان،المالديف،بروناي،تيمور الشرقية،تايوان،قبرص'),
  region('geo-europe', 'اذكر دولة في قارة أوروبا', 'بريطانيا،فرنسا،ألمانيا،إيطاليا،إسبانيا،البرتغال،هولندا،بلجيكا،سويسرا،السويد،النرويج،الدنمارك،فنلندا،روسيا،أوكرانيا،بولندا،اليونان،النمسا،أيرلندا،تشيكيا،المجر،رومانيا،صربيا،كرواتيا،أيسلندا،سلوفاكيا،سلوفينيا،البوسنة،الجبل الأسود،مقدونيا،ألبانيا،كوسوفو،بلغاريا،مولدوفا،بيلاروسيا،ليتوانيا،لاتفيا،إستونيا،لوكسمبورغ،موناكو،مالطا،قبرص،أندورا،سان مارينو،الفاتيكان،ليختنشتاين،تركيا،اسكتلندا،ويلز'),
  region('geo-africa', 'اذكر دولة في قارة أفريقيا', 'مصر،السودان،المغرب،الجزائر،تونس،ليبيا،موريتانيا،الصومال،جيبوتي،جزر القمر،جنوب أفريقيا،نيجيريا،كينيا،إثيوبيا،غانا،السنغال،تنزانيا،أوغندا،مدغشقر،مالي،تشاد،النيجر،الكاميرون،ساحل العاج،الكونغو،الكونغو الديمقراطية،أنغولا،زامبيا،زيمبابوي،موزمبيق،ناميبيا،بوتسوانا،رواندا،بوروندي،إريتريا،جنوب السودان،الغابون،غينيا،غينيا بيساو،غينيا الاستوائية،سيراليون،ليبيريا،توغو،بنين،بوركينا فاسو،غامبيا،الرأس الأخضر،أفريقيا الوسطى،مالاوي،ليسوتو،إسواتيني،موريشيوس،سيشل'),
  region('geo-americas', 'اذكر دولة في قارة أمريكا الشمالية أو الجنوبية', 'أمريكا،كندا،المكسيك،البرازيل،الأرجنتين،كولومبيا،تشيلي،بيرو،فنزويلا،كوبا،بوليفيا،باراغواي،الإكوادور،الأوروغواي،غواتيمالا،هندوراس،السلفادور،نيكاراغوا،كوستاريكا،بنما،جامايكا،هايتي،الدومينيكان،جزر البهاما،ترينيداد وتوباغو،باربادوس،غيانا،سورينام،بليز'),
);

// "... that starts with the letter X": only the names that start with it count.
const LETTERS = {
  ا: 'الألف', ب: 'الباء', ت: 'التاء', ج: 'الجيم', ح: 'الحاء', خ: 'الخاء', د: 'الدال', ر: 'الراء', ز: 'الزاي',
  س: 'السين', ش: 'الشين', ص: 'الصاد', ط: 'الطاء', ع: 'العين', غ: 'الغين', ف: 'الفاء', ق: 'القاف', ك: 'الكاف',
  ل: 'اللام', م: 'الميم', ن: 'النون', ه: 'الهاء', و: 'الواو', ي: 'الياء',
};
const BY_LETTER = [
  ['geo-countries', 'اذكر دولة تبدأ'], ['geo-capitals', 'اذكر عاصمة تبدأ'], ['geo-cities', 'اذكر مدينة تبدأ'],
  ['animals-mammals', 'اذكر حيواناً يبدأ'], ['animals-plants', 'اذكر نباتاً أو شجرة تبدأ'],
  ['names-boys', 'اذكر اسم ولد يبدأ'], ['names-girls', 'اذكر اسم بنت يبدأ'],
  ['food-dishes', 'اذكر أكلة تبدأ'], ['gen-brands', 'اذكر ماركة تبدأ'],
  ['culture-items', 'اذكر شيئاً في البيت يبدأ'], ['culture-jobs', 'اذكر مهنة تبدأ'],
];
const ARABIC = /[\u0621-\u064A]/;
const MIN_LETTER_ANSWERS = 15;
CATEGORIES.push({
  id: 'letters',
  title: 'تحدي الحروف',
  prompts: BY_LETTER.flatMap(([id, ask]) => {
    // Each name is read once and filed under its first letter.
    const byLetter = new Map();
    for (const e of find(id).entries) {
      const arabic = new Map(); // letter -> this answer's names that start with it
      const rest = []; // other-language names stay with their answer
      for (const n of e.names) {
        if (!ARABIC.test(n)) { rest.push(n); continue; }
        const letter = initialOf(n, norm);
        arabic.set(letter, [...(arabic.get(letter) || []), n]);
      }
      for (const [letter, starting] of arabic) {
        if (!byLetter.has(letter)) byLetter.set(letter, []);
        byLetter.get(letter).push({ ...e, names: [...starting, ...rest] });
      }
    }
    return Object.entries(LETTERS).flatMap(([letter, name]) => {
      const entries = byLetter.get(letter) || [];
      return entries.length >= MIN_LETTER_ANSWERS ? [{ id: `${id}~${letter}`, text: `${ask} بحرف ${name}`, entries }] : [];
    });
  }),
});
