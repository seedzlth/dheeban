import { createNet } from './net.js';
import { TURN_MIN, TURN_MAX, MAX_HEART_CAP, METER_STEP, MAX_METER_TARGET } from './engine.js';
import { CATEGORIES } from './content.js';
import { CHARACTERS, characterId, characterSvg, runnerSvg } from './characters.js';
import { sounds, isMuted, setMuted, unlock } from './audio.js';
import { watchKeyboard } from './keyboard.js';
import { dailyKey, dailyPrompts, judge, dailyStreak, dailyNumber, dailyGrid, msToNextDaily, DAILY_COUNT, DAILY_SECONDS } from './daily.js';

// ---------- Arabic copy (every visible string lives here) ----------
const nf = (n) => Number(n).toLocaleString('ar-EG');
const T = {
  name: 'ذيبان',
  tagline: 'مرّر الذئب قبل أن يعوي',
  nickLabel: 'اسمك المستعار',
  nickPh: 'اكتب اسمك',
  avatarLabel: 'اختر شخصيتك',
  quickPlay: 'العب الحين',
  online: (n) => (n <= 1 ? 'أنت المتصل الوحيد الحين، ادعُ ربعك!' : `${nf(n)} متصل الحين`),
  quickHint: 'يدخلك غرفة عامة فيها ناس ينتظرون، أو يفتح لك غرفة جديدة.',
  quickSearching: 'ندوّر لك على غرفة…',
  createPrivate: 'غرفة خاصة',
  createPublic: 'غرفة عامة',
  joinTitle: 'الانضمام إلى غرفة',
  codeLabel: 'رمز الغرفة',
  join: 'انضم',
  publicTitle: 'الغرف العامة',
  publicEmpty: 'لا توجد غرف عامة الآن. أنشئ غرفة وادعُ أصدقاءك.',
  waiting: 'في الانتظار',
  playing: 'اللعبة جارية',
  players: (a, b) => `${nf(a)} من ${nf(b)} لاعبين`,
  connecting: 'جارٍ الاتصال بخدمة الغرف…',
  offline: 'تعذّر الاتصال بخدمة الغرف. أعد تحميل الصفحة. وإذا كنت داخل Claude فتأكد أنك مسجّل الدخول.',
  migrating: 'المضيف غادر. جارٍ اختيار مضيف جديد…',
  inviteInfo: 'وصلتك دعوة إلى غرفة. اكتب اسمك ثم اضغط «انضم».',
  inviteTitle: (c) => `دعوة إلى الغرفة ${c}`,
  inviteSub: 'اكتب اسمك واختر شخصيتك، وتدخل مع ربعك على طول.',
  enterRoom: 'ادخل الغرفة',
  inviteSkip: 'لا، ودّني للصفحة الرئيسية',
  errors: {
    needNick: 'اكتب اسمك أولاً.',
    'bad-code': 'رمز الغرفة أربعة أحرف أو أرقام.',
    'no-room': 'لا توجد غرفة بهذا الرمز.',
    full: 'الغرفة ممتلئة.',
    offline: 'تعذّر الاتصال بخدمة الغرف.',
    generic: 'تعذّر تنفيذ الطلب. حاول مرة أخرى.',
    kicked: 'المضيف أخرجك من الغرفة.',
  },
  kick: 'إخراج',
  kickLabel: (n) => `إخراج ${n} من الغرفة`,
  livesWord: 'الأرواح',
  daily: 'التحدي اليومي',
  dailyShort: 'سبعة أسئلة عامة جديدة كل يوم. العب وحدك الآن.',
  dailyDesc: 'سبعة أسئلة عامة جديدة كل يوم، ونفسها لكل اللاعبين.',
  dailyRules: [
    'لكل سؤال ٢٥ ثانية. اذكر أكثر عدد ممكن من الإجابات، بالعربي أو بالإنجليزي.',
    'الإجابة الشائعة ١٠ نقاط، والمتوسطة ٢٠، والنادرة ٣٥.',
    'لا تكرر إجابة قلتها في نفس السؤال.',
  ],
  dailyStart: 'ابدأ التحدي',
  dailyView: 'عرض النتيجة',
  dailyDone: 'نتيجة اليوم',
  qOf: (a, b) => `السؤال ${nf(a)} من ${nf(b)}`,
  nextQ: 'السؤال التالي',
  finishQ: 'أنهِ التحدي',
  secondsWord: 'ثانية',
  answeredTitle: 'إجاباتك',
  noneYet: 'لم تجب بعد.',
  yourScore: 'نقاطك',
  back: 'رجوع',
  total: 'المجموع',
  streak: (n) => (n <= 1 ? 'أول يوم في سلسلتك، ارجع بكرة!' : `${nf(n)} أيام متتالية`),
  best: 'أفضل نتيجة',
  noAnswers: 'بدون إجابات',
  shareResult: 'نسخ النتيجة',
  practice: 'تدريب بأسئلة عشوائية',
  practiceLabel: 'وضع التدريب',
  toHome: 'الرئيسية',
  timeUp: 'انتهى الوقت',
  shareText: (no, total, streak, rows) => `🐺 ذيبان #${nf(no)}\n⭐ ${nf(total)} نقطة${streak ? ` · 🔥 ${nf(streak)}` : ''}\n${rows.map((r, i) => `${nf(i + 1)} ${r}`).join('\n')}`,
  nextDaily: (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return `التحدي الجاي بعد ${nf(Math.floor(m / 60))}:${String(m % 60).padStart(2, '0').replace(/\d/g, (d) => nf(+d))} ساعة`; },
  share: 'شارك',
  whatsapp: 'واتساب',
  inviteFriends: 'ادعُ ربعك',
  inviteShare: (code) => `تعال العب معي «ذيبان» 🐺 مرّر الذيب قبل لا يعوي! الغرفة ${code}`,
  resultShare: (place, n, score) => `خلصت «ذيبان» 🐺 ${place === 1 ? 'وفزت 👑' : `بالمركز ${nf(place)} من ${nf(n)}`} بـ${nf(score)} نقطة. تقدر تغلبني؟`,
  challengeFriends: 'تحدَّ ربعك في غرفة',
  rare2: 'إجابة نادرة!',
  soundOn: 'الصوت مفعّل',
  soundOff: 'الصوت مكتوم',
  leave: 'مغادرة',
  roomCode: 'رمز الغرفة',
  copyCode: 'نسخ الرمز',
  copyLink: 'نسخ رابط الدعوة',
  copied: 'تم النسخ',
  copyFail: 'تعذّر النسخ تلقائياً. حدّد الرابط وانسخه يدوياً.',
  inviteLink: 'رابط الدعوة',
  lobbyPlayers: 'اللاعبون',
  settings: 'إعدادات اللعبة',
  categories: 'الفئات',
  livesSet: 'القلوب في البداية',
  heartCap: 'أقصى عدد قلوب',
  meterSet: 'نقاط القلب',
  meterHint: 'كل إجابة تعبّي البار تحت اسمك (شائعة ١٠، متوسطة ٣٠، نادرة ٦٠). وإذا جاوبت خلال ٣ ثوانٍ تعبّي أكثر بمرة ونص. إذا امتلأ تاخذ قلب.',
  fast: 'سريع! ⚡',
  pickCat: 'أنت برا، بس تقدر تختار تصنيف السؤال الجاي',
  perAnswer: (a, b) => `${nf(a)} من ${nf(b)} إجابات`,
  countdown: 'استعدوا…',
  spare: (n) => `${n} أخذ قلب إضافي ❤`,
  qPop: 'سؤال جديد',
  qCleared: 'اكتمل السؤال! سؤال جديد',
  meterLabel: 'بار النقاط',
  placeWord: (n) => `المركز ${nf(n)}`,
  speed: 'وقت كل لاعب',
  speedHint: 'كل لاعب يوصله الذئب ياخذ هذا الوقت كاملاً.',
  secs: (n) => `${nf(n)} ثانية`,
  rarity: 'ندرة الإجابة',
  tiers: { 1: 'شائعة', 2: 'متوسطة', 3: 'نادرة جداً' },
  start: 'ابدأ اللعبة',
  need2: 'تحتاج لاعبَين على الأقل لبدء اللعبة.',
  hostWaits: 'بانتظار المضيف ليبدأ اللعبة.',
  host: 'المضيف',
  you: 'أنت',
  spectatorTag: 'متفرج',
  outTag: 'خرج',
  awayTag: 'غايب',
  yourTurn: 'دورك! اذكر إجابتك',
  turnOf: (n) => `دور ${n}`,
  waitPh: (n) => (n ? `دور ${n}… جهّز إجابتك` : 'انتظر دورك… جهّز إجابتك'),
  notYourTurn: 'مو دورك، اضغط إرسال أول ما يجيك الذيب',
  spectator: 'أنت متفرج. ستنضم في الجولة القادمة.',
  answerPh: 'إجابتك بالعربي أو English',
  answerLabel: 'إجابتك',
  send: 'إرسال',
  usedTitle: 'قيلت سابقاً',
  usedEmpty: 'لم يُذكر شيء بعد.',
  warn: 'الذئب يوشك أن يعوي!',
  stage: { 1: 'الذئب صحا…', 2: 'الذئب بدأ يزمجر', 3: 'انتبه! الوقت ينقص', 4: 'الذئب معصّب! أسرع', 5: 'الذئب بيعوي الحين!' },
  ok: (n, pts) => `${n} +${nf(pts)}`,
  rare: 'إجابة نادرة! حياة إضافية',
  unknown: 'هذه الإجابة ليست في القائمة.',
  duplicate: 'قيلت من قبل.',
  popped: (n) => `عوى الذئب على ${n}!`,
  eliminated: (n) => `خرج ${n} من الجولة.`,
  roundWinner: (n) => `فاز بالجولة ${n}`,
  noWinner: 'انتهت الجولة بلا فائز',
  bonus: (n) => `+${nf(n)} نقطة للفائز`,
  over: 'انتهت اللعبة',
  champion: 'البطل',
  points: 'نقطة',
  rematch: 'إعادة اللعب',
  hostRematch: 'بانتظار المضيف لإعادة اللعب.',
  less: 'أقل',
  more: 'أكثر',
};

const TURN_STEP = 5;

// ---------- tiny DOM helpers (text always goes through textContent) ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function wolf(cls, id = 'wolf', box = '0 0 180 196') {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('class', cls || '');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(SVGNS, 'use');
  u.setAttribute('href', `#${id}`);
  s.append(u);
  return s;
}
// The player's character. The markup is static (looked up by id), never text from a peer.
function face(avatar, cls = 'face') {
  const el = h('span', { class: cls, 'aria-hidden': 'true' });
  el.innerHTML = characterSvg(avatar);
  return el;
}
const DUNES = {
  far: '<path d="M0 130Q170 40 380 104Q560 156 760 66Q960 0 1200 96V220H0Z" fill="#A93A3C"/><path d="M760 66Q960 0 1200 96V220H640Q900 150 760 66Z" fill="#8A2C3B"/>',
  near: '<path d="M0 60Q240 0 470 58Q760 130 1200 40V220H0Z" fill="url(#dh-sand)"/><path d="M250 26Q400 30 470 58Q760 130 1200 40V220H420Q520 120 250 26Z" fill="#6B2230" opacity=".62"/>',
};
function dune(which) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('class', `dune ${which}`);
  s.setAttribute('viewBox', '0 0 1200 220');
  s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = DUNES[which];
  return s;
}
// The chase under the question. The wolf closes in as the time runs out; an accepted answer
// sends the runner ahead, further the rarer it was; when the time is up the wolf pounces.
// It only shows what the game decided: it changes no timing or score.
const FLEE_MS = 900; // matches the .runner.flee animation
function chase() {
  const lane = h('div', { class: 'lane' });
  const hunter = wolf('hunter', 'runwolf', '0 0 224 134');
  const pounce = h('div', { class: 'pounce' }, wolf());
  const node = h('div', { class: 'wolf-stage', 'aria-hidden': 'true' }, h('i', { class: 'sun' }), dune('far'), dune('near'), lane, hunter);
  const figure = (avatar, cls) => { const f = h('div', { class: `runner ${cls}` }); f.innerHTML = runnerSvg(avatar); return f; };
  let who = null;
  let cur = null;
  let clearAt = 0; // when the runner who is fleeing has left the scene
  return {
    node,
    pounceNode: pounce,
    run(id, avatar) {
      if (id === who) return;
      who = id;
      if (cur) cur.remove();
      cur = id ? figure(avatar, 'enter') : null;
      if (!cur) return;
      // One character at a time: the next one steps in once the last has run off.
      cur.style.animationDelay = `${Math.max(150, clearAt - Date.now())}ms`;
      lane.append(cur);
    },
    gap(ratio) { node.style.setProperty('--gap', Math.max(0, Math.min(1, ratio)).toFixed(3)); },
    flee(avatar, tier) {
      // The fleeing figure replaces whoever is standing there.
      lane.replaceChildren();
      cur = null;
      who = null;
      clearAt = Date.now() + FLEE_MS;
      const f = figure(avatar, `flee t${tier}`);
      f.append(h('i', { class: 'dust' }));
      lane.append(f);
      setTimeout(() => f.remove(), FLEE_MS);
    },
    pounce() {
      // The one who was caught is gone, and the next steps in after the wolf has left.
      lane.replaceChildren();
      cur = null;
      who = null;
      clearAt = Date.now() + 1150;
      pounce.classList.remove('go');
      void pounce.offsetWidth;
      pounce.classList.add('go');
      setTimeout(() => pounce.classList.remove('go'), 1150);
    },
  };
}
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// ---------- app state ----------
const app = document.getElementById('app');
const statusEl = h('div', { class: 'stack', role: 'status', 'aria-live': 'polite' });
const screenEl = h('div', { class: 'stack' });
app.replaceChildren(statusEl, screenEl);
// The desert behind every screen; body[data-scene] sets how much of it shows.
app.before(h('div', { class: 'sky', 'aria-hidden': 'true' },
  h('i', { class: 'stars' }), h('i', { class: 'sun' }), dune('far'), wolf('howler', 'howler', '0 0 170 210'), dune('near')));
document.documentElement.lang = 'ar';
document.documentElement.dir = 'rtl';

let net = null;
let conn = 'wait'; // wait | ok | offline
let view = null;
let screenKey = '';
let roomKey = '';
let seenLast = -1;
let seenWait = -1;
let seenSeq = -1;
let lastHolder = null;
let celebrated = '';
let wasMyTurn = false;
let warnTimer = null;
let toastTimer = null;
let pendingCode = '';
// A private id for this tab that survives reloads (sessionStorage), so a player who drops out
// mid-game gets their seat back when the page rejoins the room.
function tabId() {
  try {
    let id = sessionStorage.getItem('dh-pid');
    if (!id) {
      const b = new Uint8Array(12);
      crypto.getRandomValues(b);
      id = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('dh-pid', id);
    }
    return id;
  } catch { return ''; }
}
// New players get a ready name (editable) so they can play with one tap.
const PET = ['ذيب', 'صقر', 'فهد', 'نمر', 'غزال', 'وشق', 'ثعلب', 'نسر'];
const starterNick = () => `${PET[Math.floor(Math.random() * PET.length)]} ${nf(10 + Math.floor(Math.random() * 90))}`;
let profile = {
  nick: store.get('dh-nick') || starterNick(),
  avatar: store.get('dh-avatar') ? characterId(store.get('dh-avatar')) : CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id,
  pid: tabId(),
};
const home = {}; // refs to home screen elements
let onlineCount = null; // people connected to the server right now (website only)
let G = null;    // refs to game screen elements
const keyboard = watchKeyboard();

function mount(key, node) {
  // A new screen starts at the top; a redraw of the same one keeps the reader's place.
  if (key !== screenKey) window.scrollTo(0, 0);
  screenKey = key;
  document.body.dataset.scene = key === 'home' ? 'home' : /:game$|^daily-q/.test(key) ? 'game' : 'room';
  screenEl.replaceChildren(node);
}

// ---------- shared widgets ----------
function muteButton() {
  const b = h('button', { class: 'btn ghost small', type: 'button' });
  const paint = () => { b.textContent = isMuted() ? T.soundOff : T.soundOn; b.setAttribute('aria-pressed', String(isMuted())); };
  paint();
  b.addEventListener('click', () => { unlock(); setMuted(!isMuted()); paint(); if (!isMuted()) sounds.join(); });
  return b;
}

function topbar(inRoom, onLeave = () => leaveRoom(), leaveLabel = T.leave) {
  return h('div', { class: 'topbar' },
    h('div', { class: 'brand-mini' }, wolf(), T.name),
    h('div', { class: 'row' },
      muteButton(),
      inRoom ? h('button', { class: 'btn ghost small', type: 'button', onclick: onLeave }, leaveLabel) : null));
}

let SETTINGS = null; // settings of the room on screen
function lifeDots(lives) {
  const total = Math.max(SETTINGS ? SETTINGS.lives : 3, lives);
  const box = h('span', { class: 'lives', role: 'img', 'aria-label': `${T.livesWord} ${nf(Math.max(0, lives))}` });
  for (let i = 0; i < total; i++) box.append(h('span', { class: i < lives ? 'life' : 'life lost' }));
  return box;
}

function playerCard(p, v, { holder = false, showLives = false, showScore = false } = {}) {
  const s = v.state;
  const li = h('li', { class: ['player', holder ? 'holder' : '', p.id === v.me ? 'me' : '', showLives && !p.alive && !p.spectator ? 'out' : ''].join(' ').trim() });
  if (holder) li.append(wolf('wolf-badge'));
  li.append(face(p.avatar));
  const nick = h('span', { class: 'nick' }, p.nick);
  if (p.id === v.me) nick.append(h('span', { class: 'tag' }, T.you));
  if (p.id === v.me && v.isHost) nick.append(h('span', { class: 'tag host' }, T.host));
  li.append(nick);
  const meta = h('span', { class: 'meta' });
  if (showLives && p.spectator) meta.append(h('span', { class: 'tag' }, T.spectatorTag));
  else if (showLives && !p.alive) meta.append(h('span', { class: 'tag' }, T.outTag));
  else if (showLives) meta.append(lifeDots(p.lives));
  if (showLives && p.away && p.alive) meta.append(h('span', { class: 'tag' }, T.awayTag));
  if (showScore) meta.append(h('span', { class: 'score' }, `${nf(p.score)} ${T.points}`));
  li.append(meta);
  if (showLives && !p.spectator && s.settings) li.append(meterBar(p, s.settings.meterTarget));
  return li;
}

// Compact row of players shown above the question on phones, where the full cards sit
// below the fold: who holds the wolf and how many hearts everyone has left.
function stripChip(p, v, holder) {
  const out = !p.alive && !p.spectator;
  const li = h('li', { class: ['chip-p', holder ? 'holder' : '', p.id === v.me ? 'me' : '', out || p.spectator ? 'out' : ''].join(' ').trim() },
    face(p.avatar),
    h('span', { class: 'nick' }, p.nick),
    p.spectator ? h('span', { class: 'tag' }, T.spectatorTag) : out ? h('span', { class: 'tag' }, T.outTag)
      : p.away ? h('span', { class: 'tag' }, T.awayTag) : lifeDots(p.lives));
  if (holder) li.prepend(wolf('wolf-badge'));
  return li;
}

// Points meter under each player: one coloured segment per answer (rarer = longer).
// A full meter turns into a heart.
const meterSegs = new Map(); // player id -> [{ tier, amt }]
function reconcileMeter(id, total) {
  let segs = meterSegs.get(id) || [];
  const sum = segs.reduce((a, x) => a + x.amt, 0);
  if (sum < total) segs = [{ tier: 0, amt: total - sum }, ...segs];
  else if (sum > total) {
    let cut = sum - total;
    segs = segs.map((x) => ({ ...x })).filter((x) => {
      if (cut <= 0) return true;
      if (x.amt <= cut) { cut -= x.amt; return false; }
      x.amt -= cut; cut = 0; return true;
    });
  }
  meterSegs.set(id, segs);
  return segs;
}
function meterBar(p, target) {
  const segs = reconcileMeter(p.id, p.meter || 0);
  const bar = h('span', { class: 'pmeter', role: 'img', 'aria-label': `${T.meterLabel} ${nf(p.meter || 0)} / ${nf(target)}` });
  for (const x of segs) bar.append(h('i', { class: `t${x.tier}`, style: `width:${(x.amt / target) * 100}%` }));
  return bar;
}

function setStatus() {
  const msgs = [];
  if (conn === 'wait') msgs.push(h('p', { class: 'banner info' }, T.connecting));
  if (conn === 'offline' && !screenKey.startsWith('daily')) msgs.push(h('p', { class: 'banner' }, T.offline));
  if (view && view.status === 'migrating') msgs.push(h('p', { class: 'banner info' }, T.migrating));
  statusEl.replaceChildren(...msgs);
}

function confetti(n = 40) {
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#FFB938', '#C4263A', '#FFF1DA', '#1C9A78'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.5}s`;
    p.style.animationDuration = `${1.3 + Math.random()}s`;
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3200);
}
function flashScreen() {
  const f = h('div', { class: 'flash', 'aria-hidden': 'true' });
  document.body.append(f);
  setTimeout(() => f.remove(), 700);
}

// Rarity bar under the answer: fills further the rarer the answer was.
function rarityMeter() {
  const fill = h('i');
  const label = h('span', { class: 'rarity-label' });
  const box = h('div', { class: 'rarity', hidden: true, role: 'img', 'aria-label': T.rarity },
    h('div', { class: 'rarity-head' }, h('span', { class: 'muted small' }, T.rarity), label),
    h('div', { class: 'rarity-track' }, fill, h('b', { class: 'tick t1' }), h('b', { class: 'tick t2' })));
  let timer = null;
  box.show = (tier) => {
    const pct = { 1: 34, 2: 67, 3: 100 }[tier] || 0;
    box.hidden = false;
    box.className = `rarity tier${tier}`;
    box.setAttribute('aria-label', `${T.rarity}: ${T.tiers[tier] || ''}`);
    label.textContent = T.tiers[tier] || '';
    fill.style.transition = 'none';
    fill.style.width = '0%';
    void fill.offsetWidth;
    fill.style.transition = '';
    fill.style.width = `${pct}%`;
    clearTimeout(timer);
    timer = setTimeout(() => { box.hidden = true; }, 4200);
  };
  return box;
}

// ---------- home ----------
function homeScreen() {
  home.error = h('p', { class: 'error', role: 'alert' });
  home.nick = h('input', {
    class: 'input', id: 'nick', type: 'text', maxlength: '16', autocomplete: 'nickname',
    placeholder: T.nickPh, value: profile.nick,
  });
  home.code = h('input', {
    class: 'input code ltr', id: 'room-code', type: 'text', maxlength: '4', autocapitalize: 'characters',
    autocomplete: 'off', spellcheck: 'false', 'aria-label': T.codeLabel, value: pendingCode,
  });
  home.code.addEventListener('input', () => { home.code.value = home.code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  home.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); begin('join', home.code.value); } });
  home.quick = h('button', { class: 'btn quick', type: 'button', onclick: () => begin('quick') }, T.quickPlay);
  home.priv = h('button', { class: 'btn grow', type: 'button', onclick: () => begin('private') }, T.createPrivate);
  home.pub = h('button', { class: 'btn alt grow', type: 'button', onclick: () => begin('public') }, T.createPublic);
  home.joinBtn = h('button', { class: 'btn alt', type: 'button', onclick: () => begin('join', home.code.value) }, T.join);
  home.list = h('div', { class: 'public-list' });
  home.online = h('p', { class: 'online-now', role: 'status' });
  home.info = h('p', { class: 'banner info' }, T.inviteInfo);
  home.info.hidden = !pendingCode;

  const now = h('div', { class: 'char-now' });
  const paintChar = () => now.replaceChildren(face(profile.avatar, 'face big'),
    h('strong', { class: 'char-name', 'aria-live': 'polite' }, CHARACTERS.find((c) => c.id === profile.avatar).name));
  paintChar();
  const avatars = h('div', { class: 'avatars', role: 'group', 'aria-label': T.avatarLabel });
  for (const c of CHARACTERS) {
    const b = h('button', { class: 'avatar-btn', type: 'button', 'aria-label': c.name, 'aria-pressed': String(profile.avatar === c.id) }, face(c.id, 'pic'));
    b.addEventListener('click', () => {
      profile.avatar = c.id;
      for (const x of avatars.children) x.setAttribute('aria-pressed', String(x === b));
      paintChar();
    });
    avatars.append(b);
  }
  const identity = [
    h('div', { class: 'who' }, now, h('div', { class: 'field' }, h('label', { for: 'nick' }, T.nickLabel), home.nick)),
    h('div', { class: 'field' }, h('span', { class: 'muted small' }, T.avatarLabel), avatars),
  ];

  // Arriving from an invite link: only what is needed to get into that room.
  if (pendingCode) {
    home.joinBtn.className = 'btn quick';
    home.joinBtn.textContent = T.enterRoom;
    home.nick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); begin('join', pendingCode); } });
    const skip = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { pendingCode = ''; clearHash(); showHome(); } }, T.inviteSkip);
    const card = h('div', { class: 'stack' },
      topbar(false),
      h('section', { class: 'card stack sadu invite-card' },
        h('h2', null, T.inviteTitle(pendingCode)),
        h('p', { class: 'muted small' }, T.inviteSub),
        identity,
        home.error,
        home.joinBtn,
        skip));
    paintHome();
    home.joinBtn.textContent = T.enterRoom;
    return card;
  }

  const node = h('div', { class: 'stack' },
    topbar(false),
    h('div', { class: 'home-grid' },
    h('div', { class: 'stack home-side' },
    h('header', { class: 'hero' }, h('h1', null, T.name), h('p', null, T.tagline)),
    home.info),
    h('div', { class: 'stack' },
    h('section', { class: 'card stack sadu' },
      identity,
      home.error,
      home.quick,
      h('p', { class: 'muted small quick-hint' }, T.quickHint),
      home.online,
      h('div', { class: 'row' }, home.priv, home.pub)),
    dailyCard(),
    h('section', { class: 'card' },
      h('h2', null, T.joinTitle),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, home.code), home.joinBtn)),
    h('section', { class: 'card' }, h('h2', null, T.publicTitle), home.list))));
  paintHome();
  renderPublic(net ? net.listPublic() : []);
  return node;
}

function paintHome() {
  if (!home.priv) return;
  const off = conn !== 'ok';
  for (const b of [home.quick, home.priv, home.pub, home.joinBtn]) b.disabled = off;
  home.quick.textContent = T.quickPlay;
  paintOnline();
}

function paintOnline() {
  if (!home.online) return;
  home.online.hidden = onlineCount == null || conn !== 'ok';
  if (!home.online.hidden) home.online.replaceChildren(h('span', { class: 'dot', 'aria-hidden': 'true' }), T.online(onlineCount));
}

function renderPublic(list) {
  if (!home.list || screenKey !== 'home') return;
  if (!list.length) { home.list.replaceChildren(h('p', { class: 'muted' }, T.publicEmpty)); return; }
  home.list.replaceChildren(...list.map((r) => h('div', { class: 'public-item' },
    h('div', { class: 'name' },
      h('strong', null, r.host || T.name),
      h('div', { class: 'muted small' }, `${r.phase === 'lobby' ? T.waiting : T.playing} — ${T.players(r.count, r.max)}`)),
    h('button', { class: 'btn small alt', type: 'button', disabled: conn !== 'ok' || r.count >= r.max, onclick: () => begin('join', r.code) }, T.join))));
}

function showHome() {
  mount('home', homeScreen());
  setStatus();
}

async function begin(kind, code) {
  if (!net || conn !== 'ok') return;
  profile.nick = (home.nick ? home.nick.value : profile.nick).trim();
  if (!profile.nick) { home.error.textContent = T.errors.needNick; home.nick.focus(); return; }
  store.set('dh-nick', profile.nick);
  store.set('dh-avatar', profile.avatar);
  home.error.textContent = '';
  unlock();
  const buttons = [home.quick, home.priv, home.pub, home.joinBtn];
  buttons.forEach((b) => { b.disabled = true; });
  const res = kind === 'quick'
    ? await quickPlay()
    : kind === 'join'
    ? await net.joinRoom(code, profile)
    : await net.createRoom({ categories: CATEGORIES.map((c) => c.id) }, profile, { isPublic: kind === 'public' });
  if (!res.ok) {
    paintHome();
    if (home.error && screenKey === 'home') home.error.textContent = T.errors[res.reason] || T.errors.generic;
    return;
  }
  pendingCode = '';
}

// Quick play: join the fullest public room that is still waiting and has a seat;
// if none works, open a new public room for others to find.
const waitingRooms = () => net.listPublic()
  .filter((r) => r.phase === 'lobby' && r.count < r.max)
  .sort((a, b) => b.count - a.count);
async function quickPlay() {
  home.quick.textContent = T.quickSearching;
  const tried = new Set();
  for (let pass = 0; pass < 2; pass++) {
    for (const r of waitingRooms()) {
      if (tried.has(r.code)) continue;
      tried.add(r.code);
      const res = await net.joinRoom(r.code, profile);
      if (res.ok) return res;
    }
    // Two people pressing at the same moment should end up together: wait a little, look again.
    if (pass === 0) await new Promise((ok) => setTimeout(ok, 400 + Math.random() * 900));
  }
  return net.createRoom({ categories: CATEGORIES.map((c) => c.id) }, profile, { isPublic: true });
}

function handleHash() {
  // Invite links are /r/CODE on the website (so the preview can name the room); #r-CODE still works.
  const m = /^#r-([A-Za-z0-9]{4})$/.exec(location.hash) || /^\/r\/([A-Za-z0-9]{4})\/?$/.exec(location.pathname);
  if (!m) return;
  const code = m[1].toUpperCase();
  if (view && view.code === code) return;
  pendingCode = code;
  if (screenKey === 'home' && home.code) {
    // Someone who has played before joins straight away; a first-timer sees the invite card.
    if (store.get('dh-nick') && conn === 'ok') { home.code.value = code; begin('join', code); return; }
    showHome();
    home.nick.focus();
  }
}

// ---------- sharing ----------
// The phone's own share sheet when there is one (WhatsApp, X, … in one tap); otherwise copy.
const siteUrl = () => (/^https?:$/.test(location.protocol) && window.io ? `${location.origin}/` : '');
async function shareOut(text, url, note) {
  const full = url ? `${text}\n${url}` : text;
  if (navigator.share) {
    try { await navigator.share(url ? { text, url } : { text }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(full); if (note) note.textContent = T.copied; }
  catch { if (note) note.textContent = T.copyFail; }
}
function shareButtons(text, url, note, label = T.share) {
  const full = url ? `${text}\n${url}` : text;
  return [
    h('button', { class: 'btn small', type: 'button', onclick: () => shareOut(text, url, note) }, label),
    h('a', { class: 'btn alt small', href: `https://wa.me/?text=${encodeURIComponent(full)}`, target: '_blank', rel: 'noopener' }, T.whatsapp),
  ];
}

// ---------- lobby ----------
function inviteLink(code) {
  // The website serves /r/CODE; inside Claude there is no server path, so keep the #r- form.
  if (/^https?:$/.test(location.protocol) && window.io) return `${location.origin}/r/${code}`;
  return `${location.href.split('#')[0]}#r-${code}`;
}

function lobbyScreen(v) {
  const s = v.state;
  const link = inviteLink(v.code);
  const linkBox = h('input', { class: 'input ltr', readonly: true, value: link, 'aria-label': T.inviteLink });
  linkBox.addEventListener('focus', () => linkBox.select());
  const note = h('p', { class: 'muted small', role: 'status' });
  const copier = (text, btn) => async () => {
    try { await navigator.clipboard.writeText(text); note.textContent = T.copied; btn.focus(); }
    catch { linkBox.focus(); linkBox.select(); note.textContent = T.copyFail; }
  };
  const bCode = h('button', { class: 'btn alt small', type: 'button' }, T.copyCode);
  const bLink = h('button', { class: 'btn alt small', type: 'button' }, T.copyLink);
  bCode.addEventListener('click', copier(v.code, bCode));
  bLink.addEventListener('click', copier(link, bLink));

  const list = h('ul', { class: 'players' }, s.players.map((p) => {
    const card = playerCard(p, v);
    if (v.isHost && p.id !== v.me) {
      card.append(h('button', { class: 'btn ghost small kick', type: 'button', 'aria-label': T.kickLabel(p.nick), onclick: () => net.kick(p.id) }, T.kick));
    }
    return card;
  }));

  const apply = (patch) => net.setSettings({ ...s.settings, ...patch });
  const st = s.settings;
  const step = (value, lo, hi, d, key, fmt = nf) => h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': T.less, disabled: value <= lo, onclick: () => apply({ [key]: Math.max(lo, value - d) }) }, '−'),
    h('output', null, fmt(value)),
    h('button', { type: 'button', 'aria-label': T.more, disabled: value >= hi, onclick: () => apply({ [key]: Math.min(hi, value + d) }) }, '+'));
  const rows = [
    [T.livesSet, () => step(st.lives, 1, st.maxLives, 1, 'lives'), nf(st.lives)],
    [T.speed, () => h('div', { class: 'stack' }, step(st.turnMax, TURN_MIN, TURN_MAX, TURN_STEP, 'turnMax', T.secs), h('span', { class: 'muted small' }, T.speedHint)), T.secs(st.turnMax)],
    [T.heartCap, () => step(st.maxLives, 1, MAX_HEART_CAP, 1, 'maxLives'), nf(st.maxLives)],
    [T.meterSet, () => h('div', { class: 'stack' }, step(st.meterTarget, METER_STEP, MAX_METER_TARGET, METER_STEP, 'meterTarget'), h('span', { class: 'muted small' }, T.meterHint)), nf(st.meterTarget)],
  ];
  let settingsNode;
  if (v.isHost) {
    const chips = h('div', { class: 'chips' }, CATEGORIES.map((c) => {
      const on = st.categories.includes(c.id);
      return h('button', {
        class: 'chip', type: 'button', 'aria-pressed': String(on),
        onclick: () => {
          const next = on ? st.categories.filter((x) => x !== c.id) : [...st.categories, c.id];
          if (next.length) apply({ categories: next });
        },
      }, c.title);
    }));
    settingsNode = h('section', { class: 'card' },
      h('h2', null, T.settings),
      h('div', { class: 'setting' }, h('span', null, T.categories), chips),
      rows.map(([label, ctl]) => h('div', { class: 'setting' }, h('span', null, label), ctl())));
  } else {
    const titles = CATEGORIES.filter((c) => st.categories.includes(c.id)).map((c) => c.title).join('، ');
    settingsNode = h('section', { class: 'card stack' },
      h('h2', null, T.settings),
      h('p', null, `${T.categories}: ${titles}`),
      rows.map(([label, , text]) => h('p', null, `${label}: ${text}`)));
  }

  const ready = s.players.length >= 2;
  const startBtn = h('button', { class: 'btn quick', type: 'button', disabled: !ready, onclick: () => { unlock(); net.startGame(); } }, T.start);
  return h('div', { class: 'stack' },
    topbar(true),
    h('div', { class: 'lobby-grid' },
      h('div', { class: 'stack' },
        h('section', { class: 'code-box' },
          h('span', { class: 'muted' }, T.roomCode),
          h('div', { class: 'code-big ltr', 'aria-label': T.roomCode }, v.code),
          h('div', { class: 'row center' }, ...shareButtons(T.inviteShare(v.code), link, note, T.inviteFriends)),
          h('div', { class: 'row center' }, bCode, bLink),
          linkBox, note),
        h('section', { class: 'card' }, h('h2', null, `${T.lobbyPlayers} (${nf(s.players.length)}/${nf(s.maxPlayers)})`), list)),
      h('div', { class: 'stack' },
        v.isHost
          ? h('div', { class: 'stack' }, startBtn, ready ? null : h('p', { class: 'muted center-block' }, T.need2))
          : h('p', { class: 'banner info' }, T.hostWaits),
        settingsNode)));
}

// ---------- game ----------
function gameScreen(v) {
  const r = {};
  r.pill = h('span', { class: 'pill' });
  r.cat = h('p', { class: 'kicker' });
  r.prompt = h('h2', { class: 'prompt' });
  r.turn = h('p', { class: 'turn' });
  r.chase = chase();
  r.count = h('div', { class: 'countdown', hidden: true, 'aria-live': 'assertive' });
  r.alarm = h('p', { class: 'alarm', 'aria-live': 'polite' });
  r.fuse = h('i');
  r.secs = h('b', { class: 'secs' });
  r.moon = h('section', { class: 'moon' }, h('div', { class: 'row center' }, r.pill), r.cat, r.prompt, r.turn,
    r.chase.node,
    h('div', { class: 'ground' }, r.alarm, h('div', { class: 'turnclock' }, r.secs, h('div', { class: 'fuse-line', 'aria-hidden': 'true' }, r.fuse))), r.chase.pounceNode, r.count);
  r.input = h('input', {
    class: 'input', id: 'answer', type: 'text', maxlength: '60', autocomplete: 'off', autocapitalize: 'off',
    spellcheck: 'false', placeholder: T.answerPh, 'aria-label': T.answerLabel,
  });
  r.send = h('button', { class: 'btn', type: 'submit' }, T.send);
  r.form = h('form', { class: 'answer-form' }, r.input, r.send);
  r.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = r.input.value.trim();
    if (!t) return;
    if (r.form.classList.contains('waiting')) { toast(T.notYourTurn, 'info'); return; }
    unlock();
    net.sendAnswer(t);
  });
  r.toast = h('p', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  r.rarity = rarityMeter();
  r.players = h('ul', { class: 'players' });
  r.strip = h('ul', { class: 'pstrip', 'aria-label': T.lobbyPlayers });
  r.used = h('div', { class: 'used' });
  r.pick = h('section', { class: 'stack pick', hidden: true });
  r.overlay = h('div', { class: 'overlay', hidden: true });
  G = r;
  return h('div', { class: 'stack' },
    topbar(true),
    h('div', { class: 'game-grid' },
      h('div', { class: 'game-main' },
        h('div', { class: 'stage' }, r.strip, r.pick, r.moon, r.form, r.toast, r.rarity),
        h('section', null, h('h3', { class: 'section-title' }, T.usedTitle), r.used)),
      h('section', { class: 'game-side' }, h('h3', { class: 'section-title' }, T.lobbyPlayers), r.players)),
    r.overlay);
}

function toast(text, kind) {
  if (!G) return;
  G.toast.className = `toast ${kind || ''}`;
  G.toast.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (G) G.toast.textContent = ''; }, 3200);
}

// The wolf reacts to the time left on the fuse: five warning stages, each with its own
// look, sound and message, and a fuse line under it that burns down.
const STAGES = [10, 7, 5, 3, 2]; // seconds left at which each stage starts
const BEAT_MS = [0, 0, 0, 900, 550, 280]; // heartbeat for the player holding the wolf
let swellTimer = null;
let fuseAt = 0;
let freezeTo = 0;
let lastLevel = -1;
let lastBeat = 0;
function setWarn(on) {
  if (on && !swellTimer) swellTimer = setInterval(swellTick, 100);
  if (!on && swellTimer) { clearInterval(swellTimer); swellTimer = null; lastLevel = -1; if (G) { G.moon.dataset.level = '0'; G.count.hidden = true; } }
}
function swellTick() {
  if (!G || !view || !view.state) return;
  const now = Date.now();
  const st = view.state;
  const frozen = now < freezeTo;
  if (frozen && st.wait && st.wait.kind === 'countdown') {
    G.count.hidden = false;
    G.count.textContent = nf(Math.ceil((freezeTo - now) / 1000));
  } else {
    G.count.hidden = !frozen;
    if (frozen) G.count.textContent = '';
  }
  const mine = st.turn === view.me;
  setWaiting(frozen || !mine, st);
  const left = Math.max(0, fuseAt - now) / 1000;
  const max = (st.settings && st.settings.turnMax) || 30;
  G.fuse.style.width = `${Math.min(100, (Math.max(0, fuseAt - Math.max(now, freezeTo)) / 1000 / max) * 100)}%`;
  G.chase.gap((Math.max(0, fuseAt - Math.max(now, freezeTo)) / 1000) / max);
  const secs = T.secs(Math.ceil(Math.max(0, fuseAt - Math.max(now, freezeTo)) / 1000));
  if (G.secs.textContent !== secs) G.secs.textContent = secs;
  let level = 0;
  if (!frozen) for (const t of STAGES) if (left <= t) level++;
  if (level !== lastLevel) {
    const rising = level > lastLevel && lastLevel >= 0;
    lastLevel = level;
    G.moon.dataset.level = String(level);
    G.alarm.textContent = level ? T.stage[level] : '';
    if (rising && level) {
      if (mine) sounds.warn(level);
      G.alarm.classList.remove('flash-in'); void G.alarm.offsetWidth; G.alarm.classList.add('flash-in');
    }
  }
  if (mine && BEAT_MS[level] && now - lastBeat >= BEAT_MS[level]) { lastBeat = now; sounds.beat(level); }
}

// The answer field is never disabled: disabling it closes the phone keyboard every time the
// wolf moves, and on iOS it does not reopen by itself. Off-turn it is dimmed instead, says whose
// turn it is, and lets the player type ahead; sending waits for their turn.
function setWaiting(waiting, st) {
  if (!G) return;
  const holder = st && st.players.find((p) => p.id === st.turn);
  G.form.classList.toggle('waiting', waiting);
  G.send.disabled = waiting;
  G.input.setAttribute('aria-disabled', String(waiting));
  const ph = waiting ? T.waitPh(holder && holder.id !== (view && view.me) ? holder.nick : '') : T.answerPh;
  if (G.input.placeholder !== ph) G.input.placeholder = ph;
}

function nickOf(s, id) { const p = s.players.find((x) => x.id === id); return p ? p.nick : ''; }

function onLast(v, last) {
  const s = v.state;
  const mine = last.by === v.me;
  if (last.type === 'answer') {
    if (mine) { G.input.value = ''; (last.tier === 3 ? sounds.rare : sounds.correct)(); if (last.tier === 3) confetti(24); }
    else sounds.pass();
    toast(`${T.ok(last.name, last.points)}${last.fast ? ` ${T.fast}` : ''}${last.lifeGained ? ` — ${T.spare(nickOf(s, last.by))}` : ''}`, 'ok');
    { const p = s.players.find((x) => x.id === last.by); if (p) G.chase.flee(p.avatar, last.tier); }
    G.rarity.show(last.tier);
    if (!last.lifeGained) meterSegs.set(last.by, [...(meterSegs.get(last.by) || []), { tier: last.tier, amt: last.gain || last.points }]);
    else meterSegs.set(last.by, []);
    if (last.lifeGained) sounds.rare();
  } else if (last.type === 'reject') {
    if (!mine) return;
    sounds.wrong();
    toast(last.reason === 'duplicate' ? T.duplicate : T.unknown, 'bad');
    G.form.classList.remove('shake');
    void G.form.offsetWidth;
    G.form.classList.add('shake');
    G.input.select();
  } else if (last.type === 'pop') {
    sounds.pop();
    flashScreen();
    G.chase.pounce();
    const n = nickOf(s, last.by);
    toast(last.eliminated ? `${T.popped(n)} ${T.eliminated(n)}` : T.popped(n), 'pop');
  }
}

// A knocked-out player chooses the category of the next question.
function patchPick(s, me, myId) {
  const cats = CATEGORIES.filter((c) => s.settings.categories.includes(c.id));
  const show = s.phase === 'round' && !!me && !me.alive && !me.spectator && cats.length > 1;
  G.pick.hidden = !show;
  if (!show) return;
  const chosen = (s.votes || {})[myId] || '';
  // The buttons stay in place (a tap is not lost, the row keeps its scroll); only the mark moves.
  const key = cats.map((c) => c.id).join();
  if (G.pick.dataset.key !== key) {
    G.pick.dataset.key = key;
    G.pick.replaceChildren(
      h('h3', { class: 'section-title' }, T.pickCat),
      h('div', { class: 'chips' }, cats.map((c) => h('button', {
        class: 'chip', type: 'button', 'data-cat': c.id, onclick: () => net.sendVote(c.id),
      }, c.title))));
  }
  for (const b of G.pick.querySelectorAll('.chip')) b.setAttribute('aria-pressed', String(b.dataset.cat === chosen));
}

function patchGame(v) {
  const s = v.state;
  const me = s.players.find((p) => p.id === v.me);
  const holder = s.players.find((p) => p.id === s.turn);
  const myTurn = s.phase === 'round' && s.turn === v.me;
  SETTINGS = s.settings;
  G.pill.textContent = T.perAnswer(s.round.got, s.round.need);
  G.cat.textContent = s.round.category;
  const newPrompt = G.prompt.textContent !== s.round.prompt;
  G.prompt.textContent = s.round.prompt;
  G.turn.textContent = !me ? '' : me.spectator ? T.spectator : myTurn ? T.yourTurn : holder ? T.turnOf(holder.nick) : '';
  G.chase.run(holder ? holder.id : null, holder && holder.avatar);
  if (s.turn !== lastHolder) { lastHolder = s.turn; lastLevel = -1; }
  setWaiting(!myTurn || Date.now() < freezeTo, s);
  G.strip.replaceChildren(...s.players.map((p) => stripChip(p, v, p.id === s.turn && s.phase === 'round')));
  G.players.replaceChildren(...s.players.map((p) => playerCard(p, v, { holder: p.id === s.turn && s.phase === 'round', showLives: true, showScore: true })));
  G.used.replaceChildren(...(s.used.length ? s.used.map((n) => h('span', { class: 'chip' }, n)) : [h('span', { class: 'muted small' }, T.usedEmpty)]));

  patchPick(s, me, v.me);
  G.form.hidden = !!me && !me.alive; // knocked out or watching: nothing to type

  if (myTurn && !wasMyTurn) { sounds.turn(); G.input.focus({ preventScroll: true }); }
  wasMyTurn = myTurn;
  if (newPrompt) keyboard.settle(); // a longer or shorter question moves the box

  G.overlay.hidden = true;
}

function handleEvents(v) {
  const s = v.state;
  setWarn(s.phase === 'round' && v.status !== 'migrating');
  if (s.seq !== seenSeq) { seenSeq = s.seq; if (s.fuseLeft != null) fuseAt = Date.now() + s.fuseLeft; }
  if (s.wait && s.wait.seq !== seenWait) {
    seenWait = s.wait.seq;
    freezeTo = Date.now() + s.wait.ms;
    if (s.wait.kind !== 'countdown') setTimeout(() => toast(s.wait.kind === 'pop' ? T.qPop : T.qCleared, 'info'), s.wait.kind === 'pop' ? 1100 : 0);
    if (G) { G.moon.classList.remove('swap'); void G.moon.offsetWidth; G.moon.classList.add('swap'); }
  }
  if (s.last && s.last.seq !== seenLast) { seenLast = s.last.seq; onLast(v, s.last); }
}

// ---------- results ----------
function resultsScreen(v) {
  const s = v.state;
  const byId = new Map(s.players.map((p) => [p.id, p]));
  const order = (s.ranking || []).map((id) => byId.get(id)).filter(Boolean);
  const spot = (p, cls, label) => p && h('div', { class: `spot ${cls}` },
    cls === 'first' ? h('span', { class: 'crown' }, T.champion) : null,
    face(p.avatar),
    h('span', { class: 'nick' }, p.nick),
    h('span', { class: 'muted small' }, `${nf(p.score)} ${T.points}`));
  return h('div', { class: 'stack' },
    topbar(true),
    h('h2', { class: 'center-text' }, T.over),
    h('div', { class: 'podium' }, spot(order[0], 'first'), spot(order[1], 'second'), spot(order[2], 'third')),
    h('section', { class: 'card' },
      h('ol', { class: 'rank' }, order.map((p, i) => h('li', null,
        h('span', { class: 'no' }, nf(i + 1)),
        face(p.avatar),
        h('span', { class: 'nick' }, p.nick),
        h('strong', null, nf(p.score)))))),
    (() => {
      const meIdx = order.findIndex((p) => p.id === v.me);
      if (meIdx < 0) return null;
      const note = h('p', { class: 'muted small', role: 'status' });
      return h('div', { class: 'stack' },
        h('div', { class: 'row center' }, ...shareButtons(T.resultShare(meIdx + 1, order.length, order[meIdx].score), siteUrl() ? inviteLink(v.code) : '', note)),
        note);
    })(),
    v.isHost
      ? h('button', { class: 'btn', type: 'button', onclick: () => net.rematch() }, T.rematch)
      : h('p', { class: 'banner info' }, T.hostRematch));
}

// ---------- routing ----------
function setHash(code) { try { if (location.hash !== `#r-${code}`) location.hash = `r-${code}`; } catch { /* ignore */ } }
function clearHash() {
  try {
    const path = /^\/r\/[A-Za-z0-9]{4}\/?$/.test(location.pathname) ? '/' : location.pathname;
    history.replaceState(null, '', path + location.search);
  } catch { /* ignore */ }
}

async function leaveRoom() {
  setWarn(false);
  await net.leave();
  clearHash();
  roomKey = '';
  G = null;
  if (screenKey !== 'home') showHome();
}

const HOWL_MS = 1200; // long enough to see the wolf pounce
let howlTimer = null;
function endHowl() { clearTimeout(howlTimer); howlTimer = null; }

function onView(v) {
  view = v;
  setStatus();
  if (screenKey.startsWith('daily')) return;
  const s = v.state;
  if (!v.code || !s) {
    endHowl();
    setWarn(false);
    if (screenKey !== 'home') { roomKey = ''; G = null; showHome(); }
    const why = net.takeNotice();
    if (why) { clearHash(); if (home.error) home.error.textContent = T.errors[why] || T.errors.generic; }
    return;
  }
  if (roomKey !== v.code) {
    roomKey = v.code;
    seenLast = s.last ? s.last.seq : -1;
    seenWait = s.wait ? s.wait.seq : -1;
    meterSegs.clear();
    celebrated = '';
    wasMyTurn = false;
    setHash(v.code);
    sounds.join();
  }
  if (s.phase !== 'over') endHowl();
  else if (howlTimer) return;
  else if (G && s.last && s.last.type === 'pop' && s.last.seq !== seenLast) {
    // The game ended on a howl: keep the game on screen while the wolf pounces, then the results.
    handleEvents(v);
    G.form.hidden = true;
    G.pick.hidden = true;
    G.strip.replaceChildren(...s.players.map((p) => stripChip(p, v, false)));
    howlTimer = setTimeout(() => { howlTimer = null; if (view) onView(view); }, HOWL_MS);
    return;
  }
  if (s.phase === 'lobby') {
    setWarn(false);
    G = null;
    mount(`${v.code}:lobby`, lobbyScreen(v));
  } else if (s.phase === 'over') {
    setWarn(false);
    G = null;
    mount(`${v.code}:over`, resultsScreen(v));
    if (celebrated !== `${v.code}:over`) {
      celebrated = `${v.code}:over`;
      if (s.ranking && s.ranking[0] === v.me) sounds.win();
      confetti(60);
    }
  } else {
    if (screenKey !== `${v.code}:game`) mount(`${v.code}:game`, gameScreen(v));
    handleEvents(v);
    patchGame(v);
  }
}

// ---------- daily challenge (solo) ----------
const DSTORE = 'dh-daily';
const SSTORE = 'dh-streak';
const BSTORE = 'dh-best';
const loadJSON = (k) => { try { return JSON.parse(store.get(k) || 'null'); } catch { return null; } };
const todayRecord = () => { const r = loadJSON(DSTORE); return r && r.key === dailyKey() ? r : null; };
function dateLabel() {
  try { return new Date().toLocaleDateString('ar-SA-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long' }); }
  catch { return dailyKey(); }
}
let D = null; // the run in progress
let R = null; // its DOM refs

function stopDaily() {
  if (D && D.timer) clearInterval(D.timer);
  D = null;
  R = null;
}
function exitDaily() { stopDaily(); showHome(); }

function dailyCard() {
  const rec = todayRecord();
  return h('section', { class: 'card daily-card' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' },
        h('h2', null, T.daily),
        h('p', { class: 'muted small' }, rec ? `${T.dailyDone}: ${nf(rec.total)} ${T.points} · ${T.nextDaily(msToNextDaily())}` : T.dailyShort)),
      h('button', { class: 'btn', type: 'button', onclick: () => { unlock(); showDaily(); } }, rec ? T.dailyView : T.dailyStart)));
}

function showDaily() {
  stopDaily();
  const rec = todayRecord();
  if (rec) { showDailyResults(rec, false); return; }
  mount('daily-intro', h('div', { class: 'stack' },
    topbar(true, exitDaily, T.back),
    h('section', { class: 'card stack sadu daily-intro' },
      wolf('daily-wolf'),
      h('h2', null, T.daily),
      h('p', { class: 'muted' }, dateLabel()),
      h('p', null, T.dailyDesc),
      h('ul', { class: 'rules' }, T.dailyRules.map((r) => h('li', null, r))),
      h('button', { class: 'btn', type: 'button', onclick: () => { unlock(); startDaily(false); } }, T.dailyStart))));
  setStatus();
}

function startDaily(practice) {
  stopDaily();
  const key = dailyKey();
  D = {
    practice, key, prompts: dailyPrompts(practice ? `practice:${Math.random()}` : key),
    i: -1, total: 0, per: [], cur: null, used: null, timer: null, deadline: 0, lastSec: -1,
  };
  nextQuestion();
}

const catTitleOf = (p) => (CATEGORIES.find((c) => c.prompts.some((x) => x.id === p.id)) || {}).title || '';

function endQuestion() {
  if (!D) return;
  clearInterval(D.timer);
  D.timer = null;
  if (D.cur) D.per.push(D.cur);
  D.cur = null;
  nextQuestion();
}

function nextQuestion() {
  D.i++;
  if (D.i >= D.prompts.length) { finishDaily(); return; }
  const p = D.prompts[D.i];
  D.cur = { text: p.text, category: catTitleOf(p), names: [], tiers: [], pts: 0 };
  D.used = new Set();
  D.lastSec = -1;
  mount(`daily-q${D.i}`, dailyScreen(p));
  setStatus();
  D.deadline = Date.now() + DAILY_SECONDS * 1000;
  D.timer = setInterval(dailyTick, 100);
  dailyTick();
  R.input.focus({ preventScroll: true });
}

function dailyScreen(p) {
  const r = {};
  r.pill = h('span', { class: 'pill' }, T.qOf(D.i + 1, D.prompts.length));
  r.secs = h('span', { class: 'secs' });
  r.bar = h('i');
  r.timer = h('div', { class: 'timer', role: 'img', 'aria-label': T.secondsWord }, r.bar);
  r.chase = chase();
  r.chase.run('me', profile.avatar);
  r.moon = h('section', { class: 'moon', 'data-level': '0' },
    h('div', { class: 'row center' }, r.pill),
    h('p', { class: 'kicker' }, D.cur.category),
    h('h2', { class: 'prompt' }, p.text),
    r.chase.node,
    h('div', { class: 'timer-row' }, r.timer, h('span', { class: 'secs-wrap' }, r.secs, ' ', T.secondsWord)));
  r.input = h('input', {
    class: 'input', id: 'answer', type: 'text', maxlength: '60', autocomplete: 'off', autocapitalize: 'off',
    spellcheck: 'false', placeholder: T.answerPh, 'aria-label': T.answerLabel,
  });
  r.form = h('form', { class: 'answer-form' }, r.input, h('button', { class: 'btn', type: 'submit' }, T.send));
  r.toast = h('p', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  r.rarity = rarityMeter();
  r.chips = h('div', { class: 'used' });
  r.score = h('div', { class: 'big-score small-score' });
  r.steps = h('ol', { class: 'steps' });
  r.next = h('button', { class: 'btn alt', type: 'button', onclick: () => endQuestion() }, D.i + 1 >= D.prompts.length ? T.finishQ : T.nextQ);
  r.form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!D) return;
    const text = r.input.value;
    const res = judge(p, D.used, text);
    if (res.ok) {
      D.cur.names.push(res.name);
      D.cur.tiers.push(res.tier);
      D.cur.pts += res.points;
      D.total += res.points;
      r.input.value = '';
      (res.tier === 3 ? sounds.rare : sounds.correct)();
      if (res.tier === 3) confetti(20);
      dailyToast(`${res.name} +${nf(res.points)}${res.tier === 3 ? ` ${T.rare2}` : ''}`, 'ok');
      r.chase.flee(profile.avatar, res.tier);
      r.chase.run('me', profile.avatar);
      r.rarity.show(res.tier);
      paintDaily();
    } else if (res.reason !== 'empty') {
      sounds.wrong();
      dailyToast(res.reason === 'duplicate' ? T.duplicate : T.unknown, 'bad');
      r.form.classList.remove('shake');
      void r.form.offsetWidth;
      r.form.classList.add('shake');
      r.input.select();
    }
  });
  R = r;
  paintDaily();
  return h('div', { class: 'stack' },
    topbar(true, exitDaily, T.back),
    h('div', { class: 'game-grid' },
      h('div', { class: 'game-main' },
        h('div', { class: 'stage' }, r.moon, r.form, r.toast, r.rarity),
        h('section', null, h('h3', { class: 'section-title' }, T.answeredTitle), r.chips),
        r.next),
      h('section', { class: 'game-side card' },
        h('h3', { class: 'section-title' }, T.yourScore), r.score, r.steps)));
}

let dToastTimer = null;
function dailyToast(text, kind) {
  if (!R) return;
  R.toast.className = `toast ${kind || ''}`;
  R.toast.textContent = text;
  clearTimeout(dToastTimer);
  dToastTimer = setTimeout(() => { if (R) R.toast.textContent = ''; }, 2500);
}

function paintDaily() {
  if (!D || !R) return;
  R.score.textContent = nf(D.total);
  R.chips.replaceChildren(...(D.cur.names.length
    ? D.cur.names.map((n) => h('span', { class: 'chip' }, n))
    : [h('span', { class: 'muted small' }, T.noneYet)]));
  R.steps.replaceChildren(...D.prompts.map((_, i) => {
    const done = i < D.per.length;
    const state = i === D.i ? 'now' : done ? 'done' : '';
    return h('li', { class: state }, done ? `${nf(D.per[i].pts)}` : i === D.i ? `${nf(D.cur.pts)}` : '·');
  }));
}

function dailyTick() {
  if (!D || !R) return;
  const left = Math.max(0, D.deadline - Date.now());
  R.bar.style.width = `${(left / (DAILY_SECONDS * 1000)) * 100}%`;
  const sec = Math.ceil(left / 1000);
  R.secs.textContent = nf(sec);
  R.timer.classList.toggle('low', left <= 5000);
  R.chase.gap(left / (DAILY_SECONDS * 1000));
  R.moon.dataset.level = String(STAGES.filter((t) => left <= t * 1000).length);
  if (left <= 5000 && left > 0 && sec !== D.lastSec) { D.lastSec = sec; sounds.tick(); }
  if (left <= 0) { sounds.pop(); endQuestion(); }
}

function finishDaily() {
  const rec = { key: D.key, total: D.total, per: D.per };
  const practice = D.practice;
  stopDaily();
  if (!practice) {
    store.set(DSTORE, JSON.stringify(rec));
    const prev = loadJSON(SSTORE);
    store.set(SSTORE, JSON.stringify({ last: rec.key, count: dailyStreak(prev, rec.key) }));
    if (rec.total > Number(store.get(BSTORE) || 0)) store.set(BSTORE, String(rec.total));
  }
  sounds.win();
  confetti(50);
  showDailyResults(rec, practice);
}

function showDailyResults(rec, practice) {
  stopDaily();
  const streak = practice ? null : loadJSON(SSTORE);
  const best = Number(store.get(BSTORE) || 0);
  const note = h('p', { class: 'muted small', role: 'status' });
  const text = T.shareText(dailyNumber(rec.key), rec.total, streak && streak.count, dailyGrid(rec.per));
  mount('daily-results', h('div', { class: 'stack' },
    topbar(true, exitDaily, T.back),
    h('section', { class: 'card center-block' },
      h('p', { class: 'muted' }, practice ? T.practiceLabel : dateLabel()),
      h('div', { class: 'big-score' }, nf(rec.total)),
      h('p', null, T.points),
      streak && streak.count >= 1 ? h('p', { class: 'streak' }, `🔥 ${T.streak(streak.count)}`) : null,
      best ? h('p', { class: 'muted small' }, `${T.best}: ${nf(best)}`) : null,
      practice ? null : h('p', { class: 'muted small' }, T.nextDaily(msToNextDaily())),
      practice ? null : h('pre', { class: 'share-preview', dir: 'rtl' }, text),
      h('div', { class: 'row center' },
        ...(practice ? [] : shareButtons(text, siteUrl(), note)),
        h('button', { class: 'btn alt small', type: 'button', onclick: () => { exitDaily(); if (!profile.nick) { home.nick.focus(); return; } begin('private'); } }, T.challengeFriends),
        h('button', { class: 'btn alt small', type: 'button', onclick: () => { unlock(); startDaily(true); } }, T.practice),
        h('button', { class: 'btn ghost small', type: 'button', onclick: exitDaily }, T.toHome)),
      note),
    h('section', { class: 'card' },
      h('ol', { class: 'dq' }, rec.per.map((q) => h('li', null,
        h('div', { class: 'dq-head' }, h('strong', null, q.text), h('span', { class: 'score' }, `${nf(q.pts)} ${T.points}`)),
        h('div', { class: 'used' }, q.names.length ? q.names.map((n) => h('span', { class: 'chip' }, n)) : [h('span', { class: 'muted small' }, T.noAnswers)])))))));
  setStatus();
}

// ---------- boot ----------
showHome();
(async () => {
  let room = null;
  try { room = window.claude ? await window.claude.use('room') : null; } catch { room = null; }
  net = createNet(room, { memory: {
    load: () => { const ids = loadJSON('dh-seen'); return Array.isArray(ids) ? ids : []; },
    save: (ids) => store.set('dh-seen', JSON.stringify(ids)),
  } });
  net.onState(onView);
  net.onPublic(renderPublic);
  if (room && typeof room.onOnline === 'function') room.onOnline((n) => { onlineCount = n; paintOnline(); });
  conn = room ? 'ok' : 'offline';
  setStatus();
  paintHome();
  renderPublic(net.listPublic());
  handleHash();
})();
window.addEventListener('hashchange', handleHash);

// A hidden page runs its timers late or not at all (phones pause it). The host's page runs the
// game, so a host who switches apps mid-game steps out and lets another player take over; the
// room stays in the address, and coming back rejoins it with the same seat.
let steppedOut = '';
document.addEventListener('visibilitychange', () => {
  if (!net) return;
  if (document.hidden) {
    const s = view && view.state;
    const others = s && s.players.some((p) => p.id !== view.me && p.alive && !p.away);
    if (view && view.isHost && view.code && s && s.phase === 'round' && others) {
      steppedOut = view.code;
      setWarn(false);
      net.leave();
    }
  } else if (steppedOut) {
    const code = steppedOut;
    steppedOut = '';
    setHash(code);
    if (conn === 'ok' && profile.nick) begin('join', code);
  }
});
