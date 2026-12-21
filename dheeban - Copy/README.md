# ذيبان: خطوات نشر اللعبة برابط عام

بعد النشر يفتح أصحابك الرابط ويلعبون مباشرة. ما يحتاجون حساب ولا تسجيل دخول.

## المحتويات

- `public/`: صفحة اللعبة جاهزة (لا تحتاج بناء).
- `server/`: السيرفر الصغير الذي ينقل رسائل اللاعبين بين بعضهم.
- `render.yaml`: إعدادات النشر على Render.
- `src/` و `build.js`: كود اللعبة الأصلي. تحتاجه فقط إذا أردت التعديل.

## النشر المجاني على Render (من المتصفح، بدون برمجة)

### ١. ارفع الملفات إلى GitHub
1. أنشئ حساباً في [github.com](https://github.com) إذا ما عندك.
2. اضغط **New repository** وسمّه `dheeban` واضغط **Create repository**.
3. في الصفحة الجديدة اضغط **uploading an existing file**.
4. فك ضغط هذا المشروع، ثم اسحب **محتويات المجلد** (المجلدات والملفات نفسها وليس الملف المضغوط) إلى الصفحة.
5. اضغط **Commit changes**.

### ٢. أنشئ الخدمة على Render
1. أنشئ حساباً في [render.com](https://render.com) وسجّل الدخول بحساب GitHub.
2. اضغط **New +** ثم **Web Service**، واختر مستودع `dheeban`.
3. ضع هذه القيم:
   - **Language:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. اضغط **Deploy Web Service** وانتظر بضع دقائق حتى تظهر عبارة Live.
5. ستجد الرابط أعلى الصفحة بالشكل `https://dheeban-xxxx.onrender.com`. هذا هو رابط اللعبة.

(بديل أسرع: **New +** ثم **Blueprint**، واختر المستودع. سيقرأ الإعدادات من `render.yaml`.)

### ٣. العب مع أصحابك
1. افتح الرابط وأنشئ غرفة خاصة.
2. اضغط **نسخ رابط الدعوة** وأرسله لأصحابك. من يفتحه يدخل الغرفة مباشرة.
3. أو أعطهم رمز الغرفة المكوّن من أربعة أحرف.

## ملاحظات على الخطة المجانية

- تنام الخدمة بعد ١٥ دقيقة بدون أي نشاط. أول من يفتح الرابط بعدها ينتظر نحو دقيقة. افتح الرابط بنفسك قبل ما ترسله حتى تكون صاحية.
- أثناء اللعب لا تنام الخدمة.
- للخطة المجانية حد من ساعات التشغيل الشهرية. يكفي لتجربة مع أصحابك، وليس لجمهور كبير في نفس الوقت.
- لا يوجد حفظ على السيرفر. الغرف تعيش في الذاكرة فقط، وإذا أُعيد تشغيل الخدمة تختفي الغرف الجارية.
- إذا انقطع اتصال لاعب لحظة، تُعاد تحميل الصفحة عنده ويدخل الغرفة من جديد.

## التجربة على جهازك

يلزمك [Node.js](https://nodejs.org) (الإصدار ٢٠ أو أحدث):

```
npm install
npm start
```

ثم افتح `http://localhost:3000` في أكثر من تبويب للتجربة.

## التعديل على اللعبة

بعد تعديل أي ملف داخل `src/` شغّل `npm run build` لتحديث `public/index.html`. إضافة الأسئلة والفئات في `src/content.js` و `src/content-more.js`.

## Visitor stats (Render environment variables)

Set these in Render → the `dheeban` service → **Environment**. All are optional; nothing changes until one is set.

| Variable | What it turns on |
| --- | --- |
| `STATS_KEY` | A private stats page at `/stats?key=<your key>`: online now, visitors, page views, games started and peak online per day (last 7 days). Counters reset when the server restarts. |
| `CF_ANALYTICS_TOKEN` | Cloudflare Web Analytics (the 32-character token from the snippet Cloudflare gives you). |
| `GA_ID` | Google Analytics 4 (the `G-XXXXXXX` measurement id). |

The home page also shows how many people are connected right now.
