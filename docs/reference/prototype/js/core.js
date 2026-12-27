'use strict';
/* Family roadmap — core: language, state, sample family, persistence, rules, router, shared components.
   Classic scripts share these top-level names; later files add views to App. */

const App = { views: {}, actions: {}, drops: {}, hovers: {}, drawers: {}, modals: {}, ui: { drawer: null, modal: null, intro: true, lastRoute: null } };
window.App = App;

const KEY = 'family-roadmap-v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const NOW = new Date();
const NOW_YEAR = NOW.getFullYear();
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- language: English and Bahasa Indonesia ---------- */
let LANG = (() => {
  try { const l = localStorage.getItem(KEY + '-lang'); if (l === 'en' || l === 'id') return l; } catch (e) { /* none */ }
  return (navigator.language || 'en').toLowerCase().startsWith('id') ? 'id' : 'en';
})();
const T = (en, id) => (LANG === 'id' ? id : en);
const fmtDate = t => new Date(t).toLocaleDateString(LANG === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? T('just now', 'baru saja') : s < 3600 ? Math.floor(s / 60) + T(' min ago', ' mnt lalu') : s < 86400 ? Math.floor(s / 3600) + T(' h ago', ' jam lalu') : fmtDate(t); };
const count = (n, en, id) => T(`${n} ${en}${n === 1 ? '' : 's'}`, `${n} ${id}`);
/* how long a mission may take, shown instead of a target year */
const yrs = n => (n <= 0 ? T('under a year', 'kurang dari setahun') : T(`≈ ${n} ${n === 1 ? 'year' : 'years'}`, `± ${n} tahun`));
const yrsShort = n => (n <= 0 ? T('< 1 yr', '< 1 thn') : T(`${n} yr${n === 1 ? '' : 's'}`, `${n} thn`));

/* ---------- vocabulary ---------- */
const CLS_KEYS = ['HARUS', 'INGIN', 'MAMPU'];
const CLS_COL = { HARUS: 'must', INGIN: 'want', MAMPU: 'could' };
function cls(k) {
  return {
    HARUS: { label: T('MUST', 'HARUS'), q: T('What must happen?', 'Apa yang harus terjadi?'), hint: T('Non-negotiable priorities, responsibilities and essential commitments.', 'Prioritas yang tidak bisa ditawar, tanggung jawab, dan komitmen penting.'), mean: T('Essential', 'Wajib'), eg: T('Family security', 'Keamanan keluarga'), layer: T('Inner layer', 'Lapisan dalam') },
    INGIN: { label: T('WANT', 'INGIN'), q: T('What do we want?', 'Apa yang kita inginkan?'), hint: T('Aspirations, dreams and things we would love to experience.', 'Cita-cita, impian, dan hal yang ingin kita alami bersama.'), mean: T('Aspiration', 'Keinginan'), eg: T('Travel together', 'Bepergian bersama'), layer: T('Middle layer', 'Lapisan tengah') },
    MAMPU: { label: T('CAN', 'MAMPU'), q: T('What are we able to do?', 'Apa yang kita mampu lakukan?'), hint: T('Realistic opportunities given our resources, abilities and circumstances.', 'Peluang yang realistis sesuai sumber daya, kemampuan, dan keadaan kita.'), mean: T('Ability', 'Kemampuan'), eg: T('Build a family business', 'Membangun usaha keluarga'), layer: T('Outer layer', 'Lapisan luar') }
  }[k];
}
const COL_IDS = ['must', 'want', 'could', 'later'];
function col(id) {
  return {
    must: { id, title: T('Must have', 'Harus ada'), hint: T('Essential priorities and commitments.', 'Prioritas dan komitmen utama.'), ic: 'target' },
    want: { id, title: T('Want to have', 'Ingin ada'), hint: T('Important aspirations.', 'Cita-cita yang penting.'), ic: 'heart' },
    could: { id, title: T('Could have', 'Bisa ada'), hint: T('Achievable, but not essential.', 'Bisa dicapai, tetapi tidak wajib.'), ic: 'sprout' },
    later: { id, title: T('Later', 'Nanti'), hint: T('Things that can wait.', 'Hal yang bisa menunggu.'), ic: 'clock' }
  }[id];
}
/* Eisenhower matrix for family values: importance × urgency */
const QUADS = ['do', 'plan', 'share', 'later'];
function quad(k) {
  return {
    do: { t: T('Live it now', 'Jalani sekarang'), s: T('Important · Urgent', 'Penting · Mendesak'), n: T('Guides every decision today.', 'Menuntun setiap keputusan hari ini.'), ic: 'target' },
    plan: { t: T('Build over time', 'Bangun bertahap'), s: T('Important · Not urgent', 'Penting · Tidak mendesak'), n: T('Protect time for it, or it never happens.', 'Sediakan waktunya, kalau tidak takkan terjadi.'), ic: 'sprout' },
    share: { t: T('Share the load', 'Bagi peran'), s: T('Less important · Urgent', 'Kurang penting · Mendesak'), n: T('Ask for help. Do not let it crowd out the rest.', 'Minta bantuan. Jangan sampai menggeser yang lain.'), ic: 'users' },
    later: { t: T('Let it wait', 'Biarkan menunggu'), s: T('Less important · Not urgent', 'Kurang penting · Tidak mendesak'), n: T('Good, but not for this season.', 'Baik, tetapi bukan untuk musim ini.'), ic: 'clock' }
  }[k];
}
const CATEGORIES = [
  { id: 'faith', en: 'Faith', id_: 'Iman' }, { id: 'family', en: 'Family & relationships', id_: 'Keluarga & hubungan' }, { id: 'home', en: 'Home', id_: 'Rumah' },
  { id: 'finance', en: 'Financial', id_: 'Keuangan' }, { id: 'education', en: 'Education', id_: 'Pendidikan' }, { id: 'health', en: 'Health & wellness', id_: 'Kesehatan', personal: true },
  { id: 'travel', en: 'Travel & adventure', id_: 'Perjalanan & petualangan', personal: true }, { id: 'career', en: 'Career & business', id_: 'Karier & usaha', personal: true },
  { id: 'service', en: 'Service & giving', id_: 'Pelayanan & berbagi' }, { id: 'growth', en: 'Personal growth', id_: 'Pengembangan diri', personal: true }
];
const catName = id => { const c = CATEGORIES.find(x => x.id === id); return c ? T(c.en, c.id_) : T('Uncategorised', 'Tanpa kategori'); };
const PRESET_VALUES = [['Faith', 'Iman'], ['Love', 'Kasih'], ['Togetherness', 'Kebersamaan'], ['Education', 'Pendidikan'], ['Financial Responsibility', 'Tanggung Jawab Keuangan'], ['Health', 'Kesehatan'], ['Adventure', 'Petualangan'], ['Generosity', 'Kemurahan Hati'], ['Personal Growth', 'Pengembangan Diri'], ['Integrity', 'Integritas']];
const STEP_IDS = ['family', 'vision', 'missions', 'ready', 'compare', 'review', 'plan'];
function steps() {
  const names = [T('Family setup', 'Keluarga'), T('Family vision', 'Visi keluarga'), T('Individual missions', 'Misi pribadi'), T('Partner readiness', 'Kesiapan pasangan'), T('Mission comparison', 'Perbandingan misi'), T('Priority review', 'Tinjauan prioritas'), T('Yearly roadmap', 'Peta jalan tahunan')];
  return STEP_IDS.map((id, i) => ({ id, n: '0' + (i + 1), name: names[i], opt: id === 'vision' }));
}
const status = k => ({ planned: T('Planned', 'Direncanakan'), active: T('Under way', 'Berjalan'), done: T('Done', 'Selesai'), paused: T('Paused', 'Ditunda') }[k]);
const STATUS_KEYS = ['planned', 'active', 'done', 'paused'];
const ROUTES = ['timeline', 'family', 'vision', 'missions', 'ready', 'compare', 'review', 'plan', 'legacy', 'workspace', 'gallery', 'join', 'view'];

/* ---------- state ---------- */
let state;

function blankState() {
  const y = NOW.getMonth() >= 9 ? NOW_YEAR + 1 : NOW_YEAR;
  return {
    v: 2, sample: false, edited: false, creator: 'wife',
    family: { name: '', nameAuto: true, description: '', startYear: y },
    members: { wife: { name: '', joined: true, joinedAt: Date.now() }, husband: { name: '', joined: false, joinedAt: null } },
    invite: null,
    values: [],
    vision: { title: '', statement: '', skipped: false, horizon: y + 20, valueIds: [], image: null, agree: { wife: false, husband: false }, notes: [] },
    weights: { HARUS: 3, INGIN: 2, MAMPU: 2 },
    missions: [],
    submitted: { wife: false, husband: false },
    compared: false, review: null,
    confirm: { wife: false, husband: false }, published: false, dirty: false, versions: [],
    legacy: { statement: '', answers: {}, signed: { wife: false, husband: false } },
    activity: [], notices: [], gallery: { listed: true }
  };
}
/* While someone else's roadmap is on screen, `state` is that family (read only) and App.own keeps the visitor's own.
   A visitor is someone who has not started or joined a family yet: they see the gallery and nothing else. */
const own = () => App.own || state;
const isVisitor = () => !!own().sample;
/* A mission is kept as a start year plus the number of years it may take. Milestones sit a number of years after the start. */
function newMission(by, o) {
  const s0 = state ? Math.max(state.family.startYear || NOW_YEAR, NOW_YEAR) : NOW_YEAR;
  return Object.assign({
    id: uid(), by, shared: false, title: '', desc: '', category: 'family', startYear: s0, years: 3,
    valueIds: [], outcome: '', importance: 3, cls: 'INGIN', w: { HARUS: 5, INGIN: 7, MAMPU: 5 }, milestones: [],
    column: 'want', planned: false, status: 'planned', dependsOn: '', notes: [], movedBy: null, merged: []
  }, o);
}
const endY = m => m.startYear + Math.max(0, m.years || 0);
const msY = (m, s) => m.startYear + Math.max(0, s.after || 0);

function sampleState() {
  const s = blankState(), t = Date.now(), day = 864e5;
  const ms = (after, en, id, done = false) => ({ id: uid(), after, title: T(en, id), done });
  s.sample = true;
  s.family = { name: T('The Santoso Family', 'Keluarga Santoso'), nameAuto: false, description: T('Maya, Adi and two children, building a home that lasts longer than we do.', 'Maya, Adi, dan dua anak, membangun rumah yang bertahan lebih lama dari kami.'), startYear: 2025 };
  s.members = { wife: { name: 'Maya', joined: true, joinedAt: t - 40 * day }, husband: { name: 'Adi', joined: true, joinedAt: t - 39 * day } };
  s.invite = { code: 'k7m29qxd', created: t - 40 * day, expires: t - 33 * day, status: 'accepted' };
  s.values = [
    { id: 'v-faith', q: 'do', name: T('Faith', 'Iman'), note: T('We decide with eternity in view.', 'Kami memutuskan dengan memandang kekekalan.') },
    { id: 'v-love', q: 'do', name: T('Love', 'Kasih'), note: T('People before plans.', 'Orang lebih utama daripada rencana.') },
    { id: 'v-together', q: 'do', name: T('Togetherness', 'Kebersamaan'), note: T('We would rather go slower and go together.', 'Lebih baik pelan asalkan bersama.') },
    { id: 'v-education', q: 'plan', name: T('Education', 'Pendidikan'), note: T('Curiosity is something we practise at home.', 'Rasa ingin tahu dilatih di rumah.') },
    { id: 'v-finance', q: 'plan', name: T('Financial Responsibility', 'Tanggung Jawab Keuangan'), note: T('Freedom to say yes to what matters.', 'Kebebasan untuk berkata ya pada yang penting.') },
    { id: 'v-generosity', q: 'plan', name: T('Generosity', 'Kemurahan Hati'), note: T('What we have is meant to be shared.', 'Yang kami miliki untuk dibagikan.') },
    { id: 'v-health', q: 'share', name: T('Health', 'Kesehatan'), note: '' },
    { id: 'v-adventure', q: 'later', name: T('Adventure', 'Petualangan'), note: '' }
  ];
  s.vision = {
    title: T('A home that grows people', 'Rumah yang menumbuhkan'),
    statement: T('Build a loving family that grows together, lives with purpose, contributes to others, and creates a meaningful legacy.', 'Membangun keluarga yang penuh kasih, bertumbuh bersama, hidup dengan tujuan, berbagi bagi sesama, dan meninggalkan warisan yang bermakna.'),
    horizon: 2045, valueIds: ['v-faith', 'v-love', 'v-together', 'v-generosity'], image: null, agree: { wife: true, husband: true },
    notes: [{ by: 'husband', text: T('I added "contributes to others". It should not only be about us.', 'Saya tambahkan "berbagi bagi sesama". Ini bukan hanya tentang kita.'), at: t - 38 * day }, { by: 'wife', text: T('Agreed. This is the wording I want the children to hear.', 'Setuju. Kalimat ini yang ingin saya anak-anak dengar.'), at: t - 38 * day + 4e6 }]
  };
  const M = o => newMission(o.by, Object.assign({ planned: true }, o));
  s.missions = [
    M({ by: 'wife', shared: true, title: T('Raise children who love learning', 'Membesarkan anak yang cinta belajar'), category: 'education', cls: 'HARUS', w: { HARUS: 9, INGIN: 7, MAMPU: 6 }, importance: 5, startYear: 2025, years: 15, column: 'must', status: 'active',
      desc: T('Choose schools carefully, read together every week, and save early so that cost never decides what our children can study.', 'Memilih sekolah dengan cermat, membaca bersama tiap minggu, dan menabung sejak dini agar biaya tidak membatasi pilihan anak.'),
      outcome: T('Each child finishes school curious, capable and kind.', 'Setiap anak lulus dengan rasa ingin tahu, cakap, dan baik hati.'), valueIds: ['v-education', 'v-faith'], movedBy: 'husband',
      milestones: [ms(1, 'Choose a school we both believe in', 'Memilih sekolah yang kami berdua yakini', true), ms(8, 'Education fund fully started', 'Dana pendidikan berjalan penuh'), ms(15, 'First child enters university', 'Anak pertama masuk universitas')],
      notes: [{ by: 'husband', text: T('This is ours, not only yours. Let us make it a shared mission.', 'Ini milik kita, bukan hanya milikmu. Mari jadikan misi bersama.'), at: t - 20 * day }] }),
    M({ by: 'wife', title: T('Sunday is family day', 'Minggu adalah hari keluarga'), category: 'family', cls: 'HARUS', w: { HARUS: 8, INGIN: 8, MAMPU: 9 }, importance: 4, startYear: 2025, years: 1, column: 'must', status: 'done',
      desc: T('One day each week with worship, a shared meal and no work.', 'Satu hari tiap minggu untuk ibadah, makan bersama, dan tanpa pekerjaan.'), outcome: T('A weekly rhythm the children can count on.', 'Ritme mingguan yang bisa diandalkan anak-anak.'), valueIds: ['v-together', 'v-love', 'v-faith'],
      milestones: [ms(0, 'Protect Sundays in both calendars', 'Menjaga hari Minggu di kedua kalender', true), ms(1, 'One full year of unbroken Sundays', 'Setahun penuh tanpa melewatkan Minggu', true)] }),
    M({ by: 'husband', title: T('Be debt-free and secure', 'Bebas utang dan aman'), category: 'finance', cls: 'HARUS', w: { HARUS: 10, INGIN: 6, MAMPU: 7 }, importance: 5, startYear: 2025, years: 3, column: 'must', status: 'active',
      desc: T('Clear what we owe and build a reserve before we take on anything bigger.', 'Melunasi kewajiban dan membangun cadangan sebelum mengambil hal yang lebih besar.'), outcome: T('No consumer debt and six months of living costs set aside.', 'Tanpa utang konsumtif dan dana darurat enam bulan tersedia.'), valueIds: ['v-finance'],
      milestones: [ms(0, 'Agree one family budget', 'Menyepakati satu anggaran keluarga', true), ms(1, 'Clear the car loan', 'Melunasi cicilan mobil', true), ms(3, 'Emergency fund complete', 'Dana darurat terpenuhi')] }),
    M({ by: 'husband', title: T('Build our family home', 'Membangun rumah keluarga'), category: 'home', cls: 'INGIN', w: { HARUS: 5, INGIN: 9, MAMPU: 5 }, importance: 4, startYear: 2027, years: 3, column: 'want', status: 'planned',
      desc: T('A house with room for grandparents and guests, close to school and church.', 'Rumah dengan ruang untuk kakek-nenek dan tamu, dekat sekolah dan gereja.'), outcome: T('A home we own, with a table big enough for everyone.', 'Rumah milik sendiri, dengan meja yang cukup untuk semua.'), valueIds: ['v-together', 'v-finance'],
      milestones: [ms(0, 'Financial preparation', 'Persiapan keuangan'), ms(1, 'Property research', 'Mencari lokasi'), ms(2, 'Construction', 'Pembangunan'), ms(3, 'Move in', 'Pindah rumah')] }),
    M({ by: 'wife', title: T('See the world together', 'Menjelajah dunia bersama'), category: 'travel', cls: 'INGIN', w: { HARUS: 2, INGIN: 9, MAMPU: 5 }, importance: 3, startYear: 2029, years: 3, column: 'want', status: 'planned',
      desc: T('Travel while the children still want to travel with us.', 'Bepergian selagi anak-anak masih ingin ikut bersama kami.'), outcome: T('Shared memories the children will retell.', 'Kenangan bersama yang akan diceritakan ulang oleh anak-anak.'), valueIds: ['v-together', 'v-love'],
      milestones: [ms(1, 'First trip abroad as a family', 'Perjalanan pertama ke luar negeri'), ms(3, 'A month travelling together', 'Sebulan bepergian bersama')] }),
    M({ by: 'husband', title: T('Give generously, every year', 'Memberi dengan murah hati, setiap tahun'), category: 'service', cls: 'INGIN', w: { HARUS: 6, INGIN: 8, MAMPU: 7 }, importance: 4, startYear: 2026, years: 19, column: 'want', status: 'active',
      desc: T('Set aside a share of what we earn for church, family and people we will never meet.', 'Menyisihkan sebagian penghasilan untuk gereja, keluarga, dan orang yang tak pernah kami temui.'), outcome: T('Giving is a habit our children inherit.', 'Memberi menjadi kebiasaan yang diwarisi anak-anak.'), valueIds: ['v-generosity', 'v-faith'],
      milestones: [ms(0, 'Set a giving share in the budget', 'Menetapkan porsi berbagi dalam anggaran', true), ms(9, 'Fund a first scholarship', 'Membiayai beasiswa pertama'), ms(19, 'A family foundation the children run', 'Yayasan keluarga yang dikelola anak-anak')] }),
    M({ by: 'wife', title: T('A healthy rhythm at home', 'Ritme sehat di rumah'), category: 'health', cls: 'MAMPU', w: { HARUS: 5, INGIN: 6, MAMPU: 8 }, importance: 3, startYear: 2026, years: 2, column: 'could', status: 'active',
      desc: T('Move more, cook more, and stop treating check-ups as optional.', 'Lebih banyak bergerak, lebih sering memasak, dan rutin periksa kesehatan.'), outcome: T('Exercise and check-ups are routine for all four of us.', 'Olahraga dan periksa kesehatan menjadi rutinitas kami berempat.'), valueIds: ['v-health'],
      milestones: [ms(0, 'Walk together three mornings a week', 'Jalan pagi bersama tiga kali seminggu', true), ms(2, 'Yearly check-ups become routine', 'Periksa kesehatan tahunan jadi rutin')] }),
    M({ by: 'husband', title: T('Start a family business', 'Memulai usaha keluarga'), category: 'career', cls: 'MAMPU', w: { HARUS: 3, INGIN: 7, MAMPU: 6 }, importance: 3, startYear: 2031, years: 4, column: 'could', status: 'planned',
      desc: T('Turn what we are good at into something the family owns.', 'Mengubah keahlian kami menjadi sesuatu yang dimiliki keluarga.'), outcome: T('A business that supports one salary and can employ others.', 'Usaha yang menopang satu penghasilan dan membuka lapangan kerja.'), valueIds: ['v-finance', 'v-generosity'],
      milestones: [ms(0, 'Test one idea on weekends', 'Menguji satu ide di akhir pekan'), ms(2, 'First paying customers', 'Pelanggan pertama'), ms(4, 'Business supports one salary', 'Usaha menopang satu penghasilan')] })
  ];
  s.missions[7].dependsOn = s.missions[2].id;
  s.submitted = { wife: true, husband: true };
  s.compared = true; s.review = 'done';
  s.confirm = { wife: true, husband: true }; s.published = true;
  s.versions = [{ n: 1, at: t - 12 * day, by: 'husband' }];
  s.legacy = {
    statement: T('We want to be remembered as a family whose door was open, whose word could be trusted, and whose faith was visible in ordinary days.', 'Kami ingin dikenang sebagai keluarga yang pintunya terbuka, yang perkataannya dapat dipercaya, dan yang imannya tampak dalam hari-hari biasa.'),
    answers: { q1: T('Faith that is practised, not only spoken. Generosity that costs us something.', 'Iman yang dijalani, bukan hanya diucapkan. Kemurahan hati yang sungguh berkorban.'), q2: T('That home was the safest place they knew, and that we laughed a lot.', 'Bahwa rumah adalah tempat paling aman, dan kami banyak tertawa.') },
    signed: { wife: true, husband: false }
  };
  s.activity = [
    { by: 'husband', text: T('confirmed the roadmap and published version 1', 'menyetujui peta jalan dan menerbitkan versi 1'), at: t - 12 * day },
    { by: 'wife', text: T('moved “A healthy rhythm at home” to Could have', 'memindahkan “Ritme sehat di rumah” ke Bisa ada'), at: t - 14 * day },
    { by: 'husband', text: T('made “Raise children who love learning” a shared mission', 'menjadikan “Membesarkan anak yang cinta belajar” misi bersama'), at: t - 20 * day }
  ];
  s.notices = [{ id: uid(), to: 'wife', href: 'timeline', read: false, at: t - 12 * day, text: T('Adi confirmed the roadmap and published version 1.', 'Adi menyetujui peta jalan dan menerbitkan versi 1.') }];
  return s;
}
/* Data saved by the first version of this page still loads: target years become durations, values get a quadrant. */
function migrate(s) {
  if (s.v !== 2) {
    s.missions.forEach(m => {
      if (m.years == null) m.years = Math.max(0, (m.targetYear || m.startYear) - m.startYear);
      m.milestones.forEach(x => { if (x.after == null) x.after = Math.max(0, (x.year == null ? m.startYear + m.years : x.year) - m.startYear); delete x.year; });
      delete m.targetYear;
    });
    s.values.forEach((v, i) => { if (!v.q) v.q = i < 3 ? 'do' : i < 6 ? 'plan' : 'later'; });
    s.edited = true; s.v = 2;
  }
  /* fields added later get their defaults */
  if (!s.notices) s.notices = [];
  if (!s.gallery) s.gallery = { listed: true };
  if (s.family.nameAuto == null) s.family.nameAuto = !s.family.name.trim();
  if (s.vision.skipped == null) s.vision.skipped = false;
  if (s.invite && s.invite.code) s.invite.code = String(s.invite.code).toLowerCase().replace(/[^a-z0-9]/g, '');
  return s;
}
function loadState() {
  try { const r = localStorage.getItem(KEY); if (r) { const s = JSON.parse(r); if (s && (s.v === 1 || s.v === 2)) return migrate(s); } } catch (e) { /* storage unavailable */ }
  return null;
}
let saveTimer;
function save(keep) {
  const s = own(); if (!keep && !App.ui.readonly) s.edited = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ } }, 120);
}
/* Two tabs in the same browser stay in sync: one partner per tab. */
let remotePending = false;
const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'range'; };
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try { const s = JSON.parse(e.newValue); if (!s || !s.v) return; if (App.own) App.own = migrate(s); else state = migrate(s); } catch (err) { return; }
  if (typing()) remotePending = true; else { App.render(); toast(T('Updated by your partner', 'Diperbarui oleh pasangan Anda')); }
});
document.addEventListener('focusout', () => { if (remotePending) setTimeout(() => { if (!typing()) { remotePending = false; App.render(); } }, 50); });

/* ---------- people ---------- */
const other = r => (r === 'wife' ? 'husband' : 'wife');
const roleLabel = r => (r === 'wife' ? T('Wife', 'Istri') : r === 'husband' ? T('Husband', 'Suami') : T('Both', 'Berdua'));
const nameOf = r => (state.members[r] && state.members[r].name.trim()) || roleLabel(r);
function viewer() {
  let v = App.ui.viewer;
  if (!v) { try { v = sessionStorage.getItem(KEY + '-viewer'); } catch (e) { /* none */ } }
  if (v !== 'wife' && v !== 'husband') v = state.creator;
  if (!state.members[v].joined) v = state.creator;
  return v;
}
function setViewer(v) { App.ui.viewer = v; try { sessionStorage.setItem(KEY + '-viewer', v); } catch (e) { /* none */ } }

/* ---------- missions: lookups and scoring ---------- */
const M = id => state.missions.find(m => m.id === id);
const missionsBy = who => state.missions.filter(m => m.by === who);
const visibleMissions = () => { const v = viewer(); return state.missions.filter(m => m.by === v || state.submitted[m.by]); };
const valName = id => (state.values.find(v => v.id === id) || {}).name;
const liveValues = m => m.valueIds.filter(id => state.values.some(v => v.id === id));
const orderedValues = () => [...QUADS, null].flatMap(q => state.values.filter(v => (v.q || null) === q));

function clsScore(m) { const W = state.weights, tot = (W.HARUS + W.INGIN + W.MAMPU) || 1; return (W.HARUS * m.w.HARUS + W.INGIN * m.w.INGIN + W.MAMPU * m.w.MAMPU) / (tot * 10); }
/* Importance score on cards: personal importance carries 60%, the weighted MUST / WANT / CAN values 40%. */
function score(m) { return Math.round((m.importance / 5) * 60 + clsScore(m) * 40); }

/* Alignment against: family vision, family values, personal importance, feasibility, time. Values in the two "important" quadrants count in full. */
function alignment(m) {
  const v = state.vision, vals = liveValues(m);
  const overlap = vals.filter(id => v.valueIds.includes(id)).length;
  const weight = vals.reduce((a, id) => { const q = (state.values.find(x => x.id === id) || {}).q; return a + (q === 'do' || q === 'plan' ? 1 : 0.6); }, 0);
  const parts = {
    vision: overlap ? Math.min(1, 0.6 + 0.2 * overlap) : (vals.length ? 0.45 : 0.2),
    values: Math.min(1, weight / 2),
    importance: m.importance / 5,
    feasibility: m.w.MAMPU / 10,
    year: endY(m) <= (v.horizon || 9999) ? 1 : 0.55
  };
  const total = Math.round((parts.vision * 0.3 + parts.values * 0.2 + parts.importance * 0.2 + parts.feasibility * 0.15 + parts.year * 0.15) * 100);
  const level = total >= 75 ? 3 : total >= 55 ? 2 : 1;
  const label = ['', T('Loosely connected to the vision', 'Kurang terhubung dengan visi'), T('Supports the vision', 'Mendukung visi'), T('Strongly supports the vision', 'Sangat mendukung visi')][level];
  return { parts, total, level, label };
}
function progress(m) { const n = m.milestones.length; if (!n) return m.status === 'done' ? 1 : 0; return m.milestones.filter(x => x.done).length / n; }

/* ---------- business rules ---------- */
function done(id) {
  const s = state;
  switch (id) {
    case 'family': return !!s.family.name.trim() && s.values.length > 0;
    case 'vision': return done('family') && (!!s.vision.statement.trim() || !!s.vision.skipped);
    case 'missions': return done('family') && !!s.submitted[viewer()];
    case 'ready': return done('family') && s.submitted.wife && s.submitted.husband;
    case 'compare': return done('ready') && s.compared;
    case 'review': return done('compare') && (s.review === 'done' || s.review === 'skipped');
    case 'plan': return done('review') && s.published;
  }
  return false;
}
function can(id) {
  switch (id) {
    case 'vision': case 'missions': case 'ready': return done('family');
    case 'compare': return done('ready');
    case 'review': return done('compare');
    case 'plan': return done('review');
  }
  return true;
}
const nextStep = () => steps().find(s => !done(s.id)) || null;
function touchSchedule() { state.confirm = { wife: false, husband: false }; if (state.published) state.dirty = true; }
function notify(to, text, href) { state.notices.unshift({ id: uid(), to, text, href, at: Date.now(), read: false }); state.notices.length = Math.min(state.notices.length, 40); }
const unread = r => state.notices.filter(n => n.to === r && !n.read).length;
function makeInvite() { const code = Array.from({ length: 8 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join(''); return { code, created: Date.now(), expires: Date.now() + 7 * 864e5, status: 'pending' }; }
function logAct(text) { state.activity.unshift({ by: viewer(), text, at: Date.now() }); state.activity.length = Math.min(state.activity.length, 30); }

/* ---------- shared components ---------- */
const ICONS = {
  route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  flag: '<path d="M5 21V4M5 5h12l-2.5 4 2.5 4H5"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>',
  sprout: '<path d="M12 21v-9M12 13c0-4-2.800-6-7-6 0 4 2.800 6 7 6zM12 11c0-3 2-5 6.500-5 0 3-2 5-6.500 5z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  users: '<circle cx="9" cy="8.500" r="3"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6"/><circle cx="17" cy="9.500" r="2.300"/><path d="M16.500 14.200c2.700.2 4.500 2.300 4.500 5"/>',
  filter: '<path d="M4 5h16l-6 7.500V19l-4-2v-4.500z"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.500h-15z"/><path d="M10 21a2.200 2.200 0 0 0 4 0"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1.200 1.200"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1.200-1.200"/>',
  album: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="M4 17l5-4 3.500 2.500 3-2.500 4.500 4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};
const icon = (name, size = 18) => `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
/* Faceless characters: a woman for the wife, a man for the husband. */
function avatar(role, cls = '', label) {
  const body = role === 'wife'
    ? '<path class="a-hair" d="M17 31c0-11 6.500-18 15-18s15 7 15 18v15c0 3-2 5-5 5H22c-3 0-5-2-5-5z"/><path class="a-cloth" d="M9 66c0-11 9.500-17 23-17s23 6 23 17z"/><rect class="a-skin" x="27.500" y="39" width="9" height="13" rx="4"/><ellipse class="a-skin" cx="32" cy="30" rx="9.500" ry="11"/><path class="a-hair" d="M21.500 30c-1-9 3.500-15 10.500-15s11.500 6 10.500 15c-2.500-5-6-8-10.500-8.500C27.500 22 24 25 21.500 30z"/>'
    : '<path class="a-cloth" d="M7 66c0-11 10.500-16.500 25-16.500S57 55 57 66z"/><path class="a-shirt" d="M26 50l6 7 6-7-6-2z"/><rect class="a-skin" x="27" y="39" width="10" height="13" rx="4"/><ellipse class="a-skin" cx="32" cy="30" rx="10" ry="11.500"/><path class="a-hair" d="M21.300 29c-1.300-9 3.200-15.500 10.700-15.500S44 20 42.700 29c-.9-3.200-2.400-5.200-4.700-6.200-3.800 1.400-8.200 1.400-12 0-2.300 1-3.800 3-4.700 6.200z"/>';
  return `<svg class="av av-${role} ${cls}" viewBox="0 0 64 64" role="img" aria-label="${esc(label || nameOf(role))}"><rect class="a-bg" width="64" height="64"/>${body}</svg>`;
}
const tags = ids => ids.map(valName).filter(Boolean).map(n => `<span class="tag">${esc(n)}</span>`).join('');
const flag = c => `<span class="flag flag-${c}">${cls(c).label}</span>`;
function whoChip(m) { const k = m.shared ? 'both' : m.by; return `<span class="by by-${k}"><i></i>${k === 'both' ? roleLabel('both') : esc(nameOf(k))}</span>`; }
function alignPips(a) { return `<span class="align align-${a.level}" title="${a.label} (${a.total}/100)"><i></i><i></i><i></i><em>${['', T('Loose', 'Lemah'), T('Good', 'Baik'), T('Strong', 'Kuat')][a.level]}</em></span>`; }
/* Section heading in the style of the map: number, dash, title, with a small caption and a sentence beneath. */
function head(n, title, kicker, lede) { return `<header class="page-head"><h1>${n ? `<span class="num">${n}</span><span class="dash">—</span>` : ''}${title}</h1>${kicker ? `<p class="kicker">${kicker}</p>` : ''}${lede ? `<p class="lede">${lede}</p>` : ''}</header>`; }
function thread(notes, target) {
  return `<div class="thread">${notes.length ? notes.map(n => `<p class="note"><span class="by by-${n.by}"><i></i>${esc(nameOf(n.by))}</span><span>${esc(n.text)}</span><time>${ago(n.at)}</time></p>`).join('') : `<p class="quiet">${T('No notes yet.', 'Belum ada catatan.')}</p>`}
    <form class="inline" data-submit="addNote" data-target="${target}"><input id="note-${target}" aria-label="${T('Add a note', 'Tambah catatan')}" placeholder="${T('Add a note as', 'Tulis catatan sebagai')} ${esc(nameOf(viewer()))}" autocomplete="off"><button class="btn ghost sm">${T('Add note', 'Tambah')}</button></form></div>`;
}
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600); }
const scripts = {};
function loadScript(src) {
  return scripts[src] || (scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; s.remove(); rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));
}

/* ---------- router and render ---------- */
/* a share link arrives as #join-<code>, another family's roadmap as #view-<id>; everything else is a named view */
function route() {
  const h = location.hash.replace('#', ''); let r;
  if (h.startsWith('join-')) { App.ui.joinCode = h.slice(5); r = 'join'; }
  else if (h.startsWith('view-')) { App.ui.viewId = h.slice(5); r = 'view'; }
  else r = ROUTES.includes(h) && h !== 'join' && h !== 'view' ? h : (isVisitor() ? 'gallery' : 'timeline');
  if (isVisitor() && !['gallery', 'view', 'join'].includes(r)) r = 'gallery';
  return r;
}
/* swap the viewed family in or out before anything is drawn */
function syncGuest(r) {
  const want = r === 'view' ? App.ui.viewId : null;
  if (App.own) { state = App.own; App.own = null; }
  App.ui.readonly = false;
  if (want !== (App.ui.guestId || null)) { App.ui.tl = null; App.ui.intro = true; App.ui.drawer = null; App.ui.guestId = want; }
  if (!want) return true;
  const g = guestState(want); if (!g) { App.ui.guestId = null; location.hash = 'gallery'; return false; }
  App.own = state; state = g; App.ui.readonly = true; return true;
}
function go(r) { if (route() === r) App.render(); else location.hash = r; }

function brandWord() {
  const w = own().family.name.split(/\s+/).filter(x => x && !/^(the|family|keluarga|fam)$/i.test(x));
  return (w[0] || T('Family', 'Keluarga')).slice(0, 14);
}
function lockedView(r) {
  const why = {
    vision: T('Name your family and choose at least one value first. Values come before the vision.', 'Beri nama keluarga dan pilih minimal satu nilai terlebih dahulu. Nilai mendahului visi.'),
    missions: T('Name your family and choose at least one value first. Missions build on them.', 'Beri nama keluarga dan pilih minimal satu nilai dahulu. Misi dibangun di atasnya.'),
    ready: T('Name your family and choose at least one value first.', 'Beri nama keluarga dan pilih minimal satu nilai dahulu.'),
    compare: T('Both partners submit their missions before the comparison opens.', 'Kedua pasangan mengirim misi sebelum perbandingan dibuka.'),
    review: T('Compare your missions together first. The priority review follows the comparison.', 'Bandingkan misi bersama dahulu. Tinjauan prioritas menyusul.'),
    plan: T('Finish the priority review, or skip it, and the yearly roadmap opens.', 'Selesaikan atau lewati tinjauan prioritas, lalu peta jalan tahunan terbuka.')
  }[r];
  const n = nextStep();
  return `<section class="page locked">${head('', T('Not open yet', 'Belum terbuka'), T('This step opens a little later', 'Langkah ini terbuka nanti'), why)}
    <footer class="page-foot"><a class="btn" href="#${n ? n.id : 'timeline'}">${n ? `${T('Go to step', 'Ke langkah')} ${n.n} — ${n.name}` : T('Go to the timeline', 'Ke linimasa')}</a></footer></section>`;
}
function renderChrome(r) {
  const reg = !isVisitor(), ro = App.ui.readonly;
  document.documentElement.lang = LANG;
  document.body.classList.toggle('visitor', !reg);
  $('#brandName').textContent = reg ? brandWord() : T('Family Roadmap', 'Peta Keluarga');
  $('#brandSub').textContent = reg ? T('Family map', 'Peta keluarga') : T('Gallery', 'Galeri');
  $('.brand').setAttribute('href', reg ? '#timeline' : '#gallery');
  const inFlow = ['missions', 'ready', 'compare', 'review', 'plan'];
  const all = { timeline: [T('Timeline', 'Linimasa'), 'route'], vision: [T('Vision', 'Visi'), 'eye'], missions: [T('Missions', 'Misi'), 'flag'], family: [T('Values', 'Nilai'), 'grid'], gallery: [T('Gallery', 'Galeri'), 'album'], workspace: [T('Settings', 'Atur'), 'sliders'] };
  const link = (id, big) => { const [l, ic] = all[id], on = id === r || (id === 'missions' && inFlow.includes(r)) || (id === 'timeline' && r === 'legacy') || (id === 'gallery' && r === 'view'); return `<a href="#${id}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${big ? icon(ic, 22) : ''}<span>${l}</span></a>`; };
  /* visitors get the gallery only; the full menu appears once they start or join a family */
  $('#nav').innerHTML = (reg ? ['timeline', 'vision', 'missions', 'family', 'gallery', 'workspace'] : ['gallery']).map(id => link(id, false)).join('');
  $('#tabs').innerHTML = reg ? ['timeline', 'missions', 'family', 'gallery', 'workspace'].map(id => link(id, true)).join('') : '';
  $('#lang').innerHTML = [['en', 'EN', 'English'], ['id', 'ID', 'Bahasa Indonesia']].map(([l, s, full]) => `<button data-act="setLang" data-l="${l}" aria-pressed="${LANG === l}" title="${full}">${s}</button>`).join('');
  if (reg && !ro) {
    renderBell();
    const v = viewer();
    $('#who').innerHTML = ['wife', 'husband'].map(role => {
      const m = state.members[role];
      return m.joined
        ? `<button class="who-btn ${role === v ? 'on' : ''}" data-act="switchViewer" data-role="${role}" title="${role === v ? T('Viewing as ', 'Melihat sebagai ') : T('Switch to ', 'Ganti ke ')}${esc(nameOf(role))}" aria-pressed="${role === v}">${avatar(role)}${role !== v && unread(role) ? '<i class="dot"></i>' : ''}<span>${esc(nameOf(role))}</span></button>`
        : `<a class="who-btn pending" href="#family" title="${T('Invite your partner', 'Undang pasangan Anda')}">${avatar(role)}<span>${T('Invite', 'Undang')}</span></a>`;
    }).join('');
  } else {
    $('#bell').innerHTML = '';
    $('#who').innerHTML = reg ? `<a class="btn ghost sm" href="#timeline">${T('My family', 'Keluarga saya')}</a>` : `<button class="btn sm" data-act="askFresh"><span class="long">${T('Let’s start yours', 'Ayo mulai milik Anda')}</span><span class="short">${T('Start yours', 'Mulai')}</span></button>`;
  }
  /* the strip under the header says whose roadmap this is while you look at another family's */
  const bar = $('#sample');
  bar.hidden = !ro;
  if (ro) bar.innerHTML = `<a class="link" href="#gallery">← ${T('Back to the gallery', 'Kembali ke galeri')}</a><span><b>${esc(state.family.name)}</b> · ${T('example family, shown read-only', 'keluarga contoh, hanya untuk dilihat')}</span>`;
  const cta = $('#startCta'); cta.hidden = reg; document.body.classList.toggle('has-cta', !reg); cta.innerHTML = `${T('Let’s start yours', 'Ayo mulai milik Anda')}${icon('arrow', 16)}`;
  const strip = $('#steps'), list = steps();
  strip.hidden = !list.some(s => s.id === r);
  strip.innerHTML = list.map(s => {
    const st = done(s.id) ? 'done' : can(s.id) ? 'open' : 'locked';
    return `<a class="step ${st} ${s.id === r ? 'cur' : ''}" ${can(s.id) ? `href="#${s.id}"` : 'aria-disabled="true"'} ${s.id === r ? 'aria-current="step"' : ''}><i></i><span>${s.n}</span><b>${s.name}${s.opt ? ` <em>${T('optional', 'opsional')}</em>` : ''}</b></a>`;
  }).join('') + `<a class="step goal ${state.published ? 'done' : ''}" href="#timeline"><i></i><span>∞</span><b>${T('Our family timeline', 'Linimasa keluarga')}</b></a>`;
  if (!strip.hidden) { const cur = $('.step.cur', strip); if (cur) strip.scrollLeft = Math.max(0, cur.offsetLeft - 24); }
}
function renderBell() {
  const v = viewer(), list = state.notices.filter(n => n.to === v).slice(0, 8), n = unread(v), open = App.ui.bellOpen;
  $('#bell').innerHTML = `<button class="bell-btn" data-act="bellToggle" aria-expanded="${!!open}" aria-label="${T('Notifications', 'Notifikasi')}${n ? ', ' + n : ''}">${icon('bell', 20)}${n ? `<b>${n}</b>` : ''}</button>
    ${open ? `<div class="bell-panel"><p class="cap">${T('Notifications for', 'Notifikasi untuk')} ${esc(nameOf(v))}</p>${list.length ? `<ul>${list.map(x => `<li class="${x.read ? '' : 'new'}"><button data-act="noticeOpen" data-id="${x.id}"><span>${esc(x.text)}</span><time>${ago(x.at)}</time></button></li>`).join('')}</ul>` : `<p class="quiet">${T('Nothing new. You are told here when your partner joins, submits or confirms.', 'Belum ada yang baru. Anda diberi tahu di sini saat pasangan bergabung, mengirim, atau menyetujui.')}</p>`}</div>` : ''}`;
}
/* the floating invitation to start: appears once you scroll, and moves to the centre when the page ends */
function ctaSync() {
  const b = $('#startCta'); if (!b || b.hidden) return;
  const max = document.documentElement.scrollHeight - innerHeight, show = scrollY > 140 && max > 240;
  b.classList.toggle('on', show); b.classList.toggle('center', show && scrollY >= max - 48);
}
addEventListener('scroll', ctaSync, { passive: true }); addEventListener('resize', ctaSync);
function renderStepsOnly() {
  const list = steps();
  $$('#steps .step').forEach((a, i) => { const s = list[i]; if (!s) return; a.classList.toggle('done', done(s.id)); a.classList.toggle('locked', !can(s.id)); a.classList.toggle('open', can(s.id) && !done(s.id)); if (can(s.id)) { a.setAttribute('href', '#' + s.id); a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); } });
}
function renderDrawer() {
  const el = $('#drawer'), d = App.ui.drawer, top = el.scrollTop;
  el.innerHTML = d && App.drawers[d.type] ? App.drawers[d.type](d) : '';
  const open = !!el.innerHTML;
  if (!open) App.ui.drawer = null;
  el.classList.toggle('open', open); $('#scrim').classList.toggle('on', open);
  el.scrollTop = top;
}
function renderModal(force) {
  const el = $('#modal'), d = App.ui.modal, key = d ? d.type + ':' + (d.id || '') : '';
  if (!force && el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = d ? `<div class="modal-scrim" data-act="closeModal"></div>${App.modals[d.type](d)}` : '';
  el.classList.toggle('open', !!d);
}
App.render = function () {
  const r = route(); if (!syncGuest(r)) return;
  const view = App.views[r], root = $('#view'), key = r + (r === 'view' ? App.ui.viewId : '');
  const changed = App.ui.lastKey !== key;
  if (changed) { App.views[App.ui.lastRoute]?.leave?.(); if (App.ui.lastRoute) App.ui.drawer = null; }
  renderChrome(r);
  root.className = 'view view-' + r + (changed ? ' enter' : '');
  const open = can(r);
  root.innerHTML = open ? view.render() : lockedView(r);
  App.ui.lastRoute = r; App.ui.lastKey = key;
  if (open && view.mount) view.mount(root);
  renderDrawer(); renderModal();
  if (changed) scrollTo(0, 0);
  ctaSync();
  if (App.ui.focus) { const f = $(App.ui.focus); App.ui.focus = null; if (f) f.focus(); }
};
addEventListener('hashchange', () => App.render());

/* ---------- events ---------- */
function setPath(path, val) {
  const segs = path.split('.'); let o = state;
  for (let i = 0; i < segs.length - 1; i++) { o = Array.isArray(o) ? o.find(x => x.id === segs[i]) : o[segs[i]]; if (o == null) return; }
  o[segs[segs.length - 1]] = val;
}
/* what still works while another family's roadmap is on screen: looking, never changing */
const READ_ONLY_OK = new Set(['tlSelect', 'tlZoom', 'tlFitAll', 'tlJump', 'openMission', 'closeDrawer', 'closeModal', 'open3d', 'm3dZoom', 'm3dPick', 'setLang', 'askFresh', 'startFresh', 'regRole', 'go', 'galleryOpen']);
document.addEventListener('click', e => {
  if (App.ui.bellOpen && !e.target.closest('#bell')) { App.ui.bellOpen = false; renderBell(); }
  if (App.dragged) { e.preventDefault(); return; }
  const el = e.target.closest('[data-act]'); if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
  const fn = App.actions[el.dataset.act]; if (!fn) return;
  if (App.ui.readonly && !READ_ONLY_OK.has(el.dataset.act)) return;
  if (el.tagName !== 'A' && !/INPUT|LABEL/.test(e.target.tagName)) e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (App.ui.modal) App.actions.closeModal(); else if (App.ui.drawer) App.actions.closeDrawer(); else App.views[route()]?.escape?.(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-act][tabindex]') && !/BUTTON|A|INPUT/.test(e.target.tagName)) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('input', e => {
  const t = e.target, b = t.dataset && t.dataset.bind; if (!b || App.ui.readonly) return;
  const num = t.type === 'number' || t.type === 'range';
  const v = t.type === 'checkbox' ? t.checked : num ? (t.value === '' ? null : Number(t.value)) : t.value;
  if (num && v === null) return;
  setPath(b, v);
  if (t.dataset.sched !== undefined) touchSchedule();
  if (t.dataset.out) { const o = $('#' + t.dataset.out); if (o) o.textContent = t.value; }
  if (state.sample && b === 'family.name') state.sample = false;
  save();
  if (App.ui.drawer && App.drawers[App.ui.drawer.type + 'Live']) App.drawers[App.ui.drawer.type + 'Live'](App.ui.drawer, b);
  App.views[route()]?.live?.(b);
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || App.ui.readonly) return;
  if (t.dataset.change && App.actions[t.dataset.change]) App.actions[t.dataset.change](t.dataset, t, e);
  if (t.dataset.bind && t.dataset.rerender !== undefined) App.render();
});
document.addEventListener('submit', e => { e.preventDefault(); const a = e.target.dataset.submit; if (a && App.actions[a] && (!App.ui.readonly || READ_ONLY_OK.has(a))) App.actions[a](e.target.dataset, e.target, e); });

Object.assign(App.actions, {
  go: d => go(d.to),
  setLang(d) {
    if (d.l === LANG) return;
    LANG = d.l; try { localStorage.setItem(KEY + '-lang', LANG); } catch (e) { /* none */ }
    if (App.own) { state = App.own; App.own = null; App.ui.readonly = false; }
    if (state.sample && !state.edited) { state = sampleState(); save(true); }
    else if (state.family.nameAuto) { state.family.name = autoFamilyName(); save(true); }
    App.render(); renderModal(true);
  },
  bellToggle() { App.ui.bellOpen = !App.ui.bellOpen; renderBell(); },
  noticeOpen(d) { const n = state.notices.find(x => x.id === d.id); if (!n) return; n.read = true; App.ui.bellOpen = false; save(true); go(can(n.href) ? n.href : 'missions'); },
  switchViewer(d) { if (d.role === viewer()) return; setViewer(d.role); App.ui.drawer = null; App.ui.bellOpen = false; App.render(); toast(T('Viewing as ', 'Melihat sebagai ') + nameOf(d.role)); },
  closeDrawer() { App.ui.drawer = null; App.render(); },
  closeModal() { App.modals[App.ui.modal?.type + 'Close']?.(); App.ui.modal = null; renderModal(); },
  openMission(d) { App.ui.drawer = { type: 'mission', id: d.id }; renderDrawer(); },
  addNote(d, form) {
    const inp = $('input', form), text = inp.value.trim(); if (!text) return;
    const list = d.target === 'vision' ? state.vision.notes : (M(d.target) || {}).notes; if (!list) return;
    list.push({ by: viewer(), text, at: Date.now() }); save(); App.ui.focus = '#note-' + d.target; App.render();
  },
  askFresh() { App.ui.modal = { type: 'fresh' }; renderModal(); setTimeout(() => $('#regName')?.focus(), 60); },
  regRole(d) { App.ui.regName = $('#regName').value; App.ui.regRole = d.role; renderModal(true); $('#regName')?.focus(); },
  /* registering: a name and a role are enough to open a family workspace */
  startFresh() {
    const role = App.ui.regRole || 'wife', name = ($('#regName') ? $('#regName').value : '').trim(), s = blankState();
    if (role === 'husband') { s.creator = 'husband'; s.members.husband.joined = true; s.members.husband.joinedAt = Date.now(); s.members.wife.joined = false; s.members.wife.joinedAt = null; }
    s.members[role].name = name; s.invite = makeInvite();
    App.own = null; App.ui.readonly = false; state = s; state.family.name = autoFamilyName();
    App.ui.modal = null; App.ui.viewer = null; App.ui.tl = null; App.ui.intro = true; App.ui.regName = '';
    try { sessionStorage.removeItem(KEY + '-viewer'); } catch (e) { /* none */ }
    save(); renderModal(); go('family'); toast(T('Your family workspace is ready', 'Ruang keluarga Anda sudah siap'));
  },
  /* a quick way to see every screen filled in: the sample family becomes your own */
  loadSample() { state = sampleState(); state.sample = false; App.ui.modal = null; App.ui.viewer = null; App.ui.tl = null; App.ui.intro = true; save(); renderModal(); go('timeline'); toast(T('The sample family is now yours to edit', 'Keluarga contoh kini bisa Anda ubah')); },
  signOut() { state = sampleState(); App.ui.viewer = null; App.ui.tl = null; save(true); go('gallery'); toast(T('You are back in the gallery as a visitor', 'Anda kembali ke galeri sebagai pengunjung')); }
});
App.modals.fresh = () => {
  const role = App.ui.regRole || 'wife', has = !isVisitor();
  return `<div class="modal-box small"><p class="kicker">${T('Let’s start yours', 'Ayo mulai milik Anda')}</p><h2>${T('Start your family roadmap', 'Mulai peta jalan keluarga Anda')}</h2>
  <form data-submit="startFresh">
    <label class="field"><span>${T('Your name', 'Nama Anda')}</span><input id="regName" value="${esc(App.ui.regName || '')}" placeholder="${T('First name is enough', 'Nama depan saja cukup')}" autocomplete="off" maxlength="30"></label>
    <div class="field"><span>${T('I am the', 'Saya adalah')}</span><div class="reg-roles">${['wife', 'husband'].map(r => `<button type="button" class="reg-role ${role === r ? 'on' : ''}" data-act="regRole" data-role="${r}" aria-pressed="${role === r}">${avatar(r, 'lg', roleLabel(r))}<b>${roleLabel(r)}</b></button>`).join('')}</div></div>
    <p>${has ? T('This replaces the family now saved in this browser with a blank one.', 'Ini mengganti keluarga yang tersimpan di peramban ini dengan yang kosong.') : T('You get your own timeline, missions and values, and a link to invite your partner.', 'Anda mendapat linimasa, misi, dan nilai sendiri, serta tautan untuk mengundang pasangan.')} ${T('Prototype: there is no account or password, and everything is saved in this browser.', 'Prototipe: tanpa akun atau kata sandi, dan semuanya tersimpan di peramban ini.')}</p>
    <p class="btnrow"><button class="btn">${T('Create my family', 'Buat keluarga saya')}</button><button type="button" class="link" data-act="closeModal">${T('Keep looking around', 'Lihat-lihat dulu')}</button></p>
  </form></div>`;
};

/* ---------- drag and drop (pointer based, so it works with mouse, pen and touch) ---------- */
const Drag = { d: null };
document.addEventListener('pointerdown', e => {
  if (App.ui.readonly || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const src = e.target.closest('[data-drag]'); if (!src) return;
  const grip = e.target.closest('[data-grip]');
  if (!grip && e.target.closest('button:not([data-drag]),a,input,select,textarea,label')) return;
  if (e.pointerType !== 'mouse' && !grip) return;
  Drag.d = { src, id: src.dataset.drag, kind: src.dataset.kind, x: e.clientX, y: e.clientY, on: false, zone: null, before: null };
});
addEventListener('pointermove', e => {
  const d = Drag.d; if (!d) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.on = true;
    const r = d.src.getBoundingClientRect(), g = d.src.cloneNode(true);
    g.classList.add('drag-ghost'); g.removeAttribute('data-drag'); g.removeAttribute('data-drop'); g.style.cssText += `;width:${r.width}px;height:${r.height}px;`;
    d.ox = d.x - r.left; d.oy = d.y - r.top; d.ghost = g; document.body.appendChild(g);
    d.src.classList.add('dragging'); document.body.classList.add('is-dragging');
  }
  d.ghost.style.transform = `translate(${e.clientX - d.ox}px,${e.clientY - d.oy}px) rotate(1.500deg)`;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  let zone = el && el.closest('[data-drop]');
  while (zone && !(zone.dataset.accept || '').split(' ').includes(d.kind)) zone = zone.parentElement && zone.parentElement.closest('[data-drop]');
  if (d.zone !== zone) { d.zone && d.zone.classList.remove('drop-on'); zone && zone.classList.add('drop-on'); d.zone = zone; }
  const b = el && el.closest('[data-drag]');
  const before = b && b !== d.src && zone && zone.contains(b) && b !== zone ? b : null;
  if (d.beforeEl !== before) { d.beforeEl && d.beforeEl.classList.remove('drop-before'); before && before.classList.add('drop-before'); d.beforeEl = before; }
  d.before = before ? before.dataset.drag : null;
  if (zone && App.hovers[zone.dataset.drop]) App.hovers[zone.dataset.drop](zone, e, d);
  const sc = zone && zone.closest('[data-autoscroll]');
  if (sc) { const r = sc.getBoundingClientRect(); if (e.clientX > r.right - 48) sc.scrollLeft += 14; else if (e.clientX < r.left + 48) sc.scrollLeft -= 14; }
});
function endDrag(e) {
  const d = Drag.d; if (!d) return; Drag.d = null; if (!d.on) return;
  d.ghost.remove(); d.src.classList.remove('dragging'); document.body.classList.remove('is-dragging');
  d.zone && d.zone.classList.remove('drop-on'); d.beforeEl && d.beforeEl.classList.remove('drop-before');
  App.dragged = true; setTimeout(() => { App.dragged = false; }, 80);
  if (d.zone && e.type === 'pointerup' && App.drops[d.zone.dataset.drop]) App.drops[d.zone.dataset.drop]({ id: d.id, kind: d.kind, zone: d.zone, before: d.before, x: e.clientX, y: e.clientY });
}
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
