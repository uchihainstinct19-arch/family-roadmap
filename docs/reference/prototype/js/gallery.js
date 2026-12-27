'use strict';
/* The family gallery (the landing page), viewing another family's roadmap, and joining from a share link. */

/* ---------- example families ---------- */
/* In the full product this is every family that started a roadmap and did not hide it.
   Each is a complete roadmap, so it opens in the same view as your own, read-only.
   mission: [by, flag, title, starts after n years, takes n years, value indexes, outcome, milestones [after, title, done]] */
function exampleFamilies() {
  return [
    { id: 'wijaya', name: T('The Wijaya Family', 'Keluarga Wijaya'), who: ['Rina', 'Dimas'], since: 2024, horizon: 2050,
      about: T('Two teachers and three children in a small town.', 'Dua guru dan tiga anak di kota kecil.'),
      visionTitle: T('Leave it better', 'Tinggalkan lebih baik'),
      vision: T('A family that prays together, works honestly and leaves every place better than we found it.', 'Keluarga yang berdoa bersama, bekerja jujur, dan meninggalkan setiap tempat lebih baik dari sebelumnya.'),
      values: [[T('Faith', 'Iman'), 'do'], [T('Integrity', 'Integritas'), 'do'], [T('Education', 'Pendidikan'), 'plan'], [T('Generosity', 'Kemurahan Hati'), 'plan'], [T('Health', 'Kesehatan'), 'share']],
      missions: [
        ['h', 'HARUS', T('Own our home without debt', 'Memiliki rumah tanpa utang'), 0, 8, [1], T('The house is ours, with nothing owed.', 'Rumah menjadi milik kami, tanpa utang.'), [[1, T('Agree the monthly amount', 'Menyepakati jumlah bulanan'), true], [5, T('Half paid', 'Lunas separuh'), false], [8, T('Final payment', 'Pembayaran terakhir'), false]]],
        ['w', 'HARUS', T('See three children through university', 'Mengantar tiga anak sampai lulus kuliah'), 2, 20, [2, 0], T('All three graduate without debt.', 'Ketiganya lulus tanpa utang.'), [[4, T('Education savings for each child', 'Tabungan pendidikan tiap anak'), false], [12, T('First child enrols', 'Anak pertama mendaftar'), false]]],
        ['w', 'INGIN', T('A pilgrimage together', 'Berziarah bersama'), 3, 4, [0], T('All five of us go, and come back changed.', 'Kami berlima berangkat, dan pulang dengan hati baru.'), [[3, T('Save the full cost', 'Menabung seluruh biaya'), false]]],
        ['h', 'MAMPU', T('Open a small bakery', 'Membuka toko roti kecil'), 9, 4, [3, 1], T('A shop that pays its own way and feeds the neighbours.', 'Toko yang mandiri dan mengenyangkan tetangga.'), [[1, T('Sell at the weekend market', 'Berjualan di pasar akhir pekan'), false]]]] },
    { id: 'hartono', name: T('The Hartono Family', 'Keluarga Hartono'), who: ['Sari', 'Budi'], since: 2026, horizon: 2046,
      about: T('Three generations within ten minutes of each other.', 'Tiga generasi yang tinggal berdekatan.'),
      visionTitle: T('The house everyone comes back to', 'Rumah tempat semua pulang'),
      vision: T('Stay close across three generations, and make our home the place everyone comes back to.', 'Tetap dekat lintas tiga generasi, dan menjadikan rumah tempat semua orang pulang.'),
      values: [[T('Togetherness', 'Kebersamaan'), 'do'], [T('Love', 'Kasih'), 'do'], [T('Health', 'Kesehatan'), 'plan'], [T('Adventure', 'Petualangan'), 'later']],
      missions: [
        ['w', 'HARUS', T('Care for our parents at home', 'Merawat orang tua di rumah'), 0, 10, [1, 0], T('Our parents grow old among family.', 'Orang tua kami menua di tengah keluarga.'), [[0, T('Prepare the ground-floor room', 'Menyiapkan kamar lantai bawah'), true], [2, T('Share the care between siblings', 'Berbagi peran merawat dengan saudara'), false]]],
        ['h', 'INGIN', T('One family trip every year', 'Satu perjalanan keluarga setiap tahun'), 1, 19, [0, 3], T('Twenty trips the grandchildren will remember.', 'Dua puluh perjalanan yang dikenang para cucu.'), [[1, T('First trip, close to home', 'Perjalanan pertama, dekat rumah'), false], [10, T('A trip across the islands', 'Perjalanan lintas pulau'), false]]],
        ['h', 'MAMPU', T('Run a half marathon together', 'Lari setengah maraton bersama'), 0, 2, [2], T('Both of us cross the line.', 'Kami berdua mencapai garis akhir.'), [[1, T('Ten kilometres without stopping', 'Sepuluh kilometer tanpa berhenti'), false]]],
        ['w', 'INGIN', T('Sunday lunch for the whole family', 'Makan siang Minggu untuk seluruh keluarga'), 0, 1, [0, 1], T('A table that is full every week.', 'Meja yang penuh setiap minggu.'), [[0, T('Start with once a month', 'Mulai dari sebulan sekali'), true], [1, T('Every Sunday', 'Setiap hari Minggu'), false]]]] },
    { id: 'siregar', name: T('The Siregar Family', 'Keluarga Siregar'), who: ['Maria', 'Jonathan'], since: 2025, horizon: 2060,
      about: T('A workshop, two children and a long view.', 'Sebuah bengkel, dua anak, dan pandangan jauh ke depan.'),
      visionTitle: T('Something that outlives us', 'Sesuatu yang melampaui usia kami'),
      vision: T('Build something that outlives us: children of good character and a business that serves our town.', 'Membangun sesuatu yang melampaui usia kami: anak-anak berkarakter baik dan usaha yang melayani kota kami.'),
      values: [[T('Integrity', 'Integritas'), 'do'], [T('Financial Responsibility', 'Tanggung Jawab Keuangan'), 'do'], [T('Generosity', 'Kemurahan Hati'), 'plan'], [T('Personal Growth', 'Pengembangan Diri'), 'plan'], [T('Togetherness', 'Kebersamaan'), 'share']],
      missions: [
        ['h', 'HARUS', T('Six months of savings', 'Tabungan enam bulan'), 0, 2, [1], T('A reserve that lets us sleep.', 'Cadangan yang membuat kami tenang.'), [[0, T('One budget for the household', 'Satu anggaran rumah tangga'), true], [2, T('Reserve complete', 'Cadangan terpenuhi'), false]]],
        ['w', 'HARUS', T('Dinner at one table, every night', 'Makan malam satu meja, setiap malam'), 0, 1, [4], T('No screens, one table, every night.', 'Tanpa layar, satu meja, setiap malam.'), [[1, T('A full year kept', 'Setahun penuh terjaga'), true]]],
        ['h', 'INGIN', T('Grow the family workshop to ten staff', 'Mengembangkan bengkel keluarga hingga sepuluh karyawan'), 3, 12, [0, 1], T('Ten people earn an honest living with us.', 'Sepuluh orang mencari nafkah yang jujur bersama kami.'), [[2, T('Hire the first two', 'Merekrut dua orang pertama'), false], [8, T('Open a second site', 'Membuka lokasi kedua'), false]]],
        ['w', 'INGIN', T('Fund a village scholarship', 'Membiayai beasiswa desa'), 10, 15, [2], T('One student a year, for as long as we can.', 'Satu siswa per tahun, selama kami mampu.'), [[1, T('First student chosen', 'Siswa pertama terpilih'), false]]],
        ['w', 'MAMPU', T('Both finish a master’s degree', 'Keduanya lulus magister'), 2, 6, [3], T('Two degrees, taken in turns.', 'Dua gelar, ditempuh bergantian.'), [[3, T('First degree finished', 'Gelar pertama selesai'), false]]]] },
    { id: 'tan', name: T('The Tan Family', 'Keluarga Tan'), who: ['Grace', 'Daniel'], since: 2027, horizon: 2047,
      about: T('Newly married, one suitcase each.', 'Baru menikah, masing-masing satu koper.'),
      visionTitle: T('Simply, freely, together', 'Sederhana, lapang, bersama'),
      vision: T('Live simply, give freely, and see the world while the children still want to come along.', 'Hidup sederhana, memberi dengan lapang, dan menjelajah dunia selagi anak-anak masih ingin ikut.'),
      values: [[T('Faith', 'Iman'), 'do'], [T('Generosity', 'Kemurahan Hati'), 'do'], [T('Adventure', 'Petualangan'), 'plan'], [T('Financial Responsibility', 'Tanggung Jawab Keuangan'), 'share']],
      missions: [
        ['h', 'HARUS', T('Pay off the apartment', 'Melunasi apartemen'), 0, 9, [3], T('A home with no payments left.', 'Rumah tanpa cicilan tersisa.'), [[4, T('Half way', 'Separuh jalan'), false], [9, T('Paid in full', 'Lunas'), false]]],
        ['w', 'INGIN', T('A year abroad as a family', 'Setahun tinggal di luar negeri'), 6, 2, [2], T('The children speak about it for the rest of their lives.', 'Anak-anak menceritakannya seumur hidup.'), [[1, T('Choose the country', 'Memilih negara'), false]]],
        ['w', 'MAMPU', T('Learn a third language together', 'Belajar bahasa ketiga bersama'), 1, 3, [2], T('We can order dinner and argue politely.', 'Kami bisa memesan makanan dan berdebat dengan sopan.'), [[1, T('A lesson every week', 'Satu pelajaran tiap minggu'), false]]],
        ['h', 'INGIN', T('Give a tenth, every year', 'Menyisihkan sepersepuluh, setiap tahun'), 0, 20, [1, 0], T('Giving comes first in the budget.', 'Berbagi menjadi pos pertama dalam anggaran.'), [[0, T('Set it up from the first salary', 'Memulainya sejak gaji pertama'), false]]]] }
  ];
}
const guestCache = {};
function guestState(id) {
  const key = id + ':' + LANG; if (guestCache[key]) return guestCache[key];
  let s;
  if (id === 'santoso') { s = sampleState(); s.sample = false; }
  else {
    const f = exampleFamilies().find(x => x.id === id); if (!f) return null;
    s = blankState();
    s.family = { name: f.name, nameAuto: false, description: f.about, startYear: f.since };
    s.members = { wife: { name: f.who[0], joined: true, joinedAt: null }, husband: { name: f.who[1], joined: true, joinedAt: null } };
    s.values = f.values.map(([name, q], i) => ({ id: 'v' + i, name, q, note: '' }));
    s.vision = Object.assign(s.vision, { title: f.visionTitle, statement: f.vision, horizon: f.horizon, valueIds: ['v0', 'v1'], agree: { wife: true, husband: true } });
    const W = { HARUS: { HARUS: 9, INGIN: 6, MAMPU: 7 }, INGIN: { HARUS: 4, INGIN: 9, MAMPU: 6 }, MAMPU: { HARUS: 4, INGIN: 6, MAMPU: 8 } };
    s.missions = f.missions.map(([by, c, title, at, years, vals, outcome, ms]) => {
      const start = f.since + at, steps = ms.map(([after, t, done]) => ({ id: uid(), after, title: t, done: !!done }));
      return newMission(by === 'w' ? 'wife' : 'husband', { title, cls: c, startYear: start, years, valueIds: vals.map(i => 'v' + i), outcome, milestones: steps, w: W[c], importance: { HARUS: 5, INGIN: 4, MAMPU: 3 }[c], column: CLS_COL[c], planned: true,
        status: steps.length && steps.every(x => x.done) ? 'done' : start <= NOW_YEAR ? 'active' : 'planned' });
    });
    s.submitted = { wife: true, husband: true }; s.compared = true; s.review = 'done'; s.confirm = { wife: true, husband: true }; s.published = true;
    s.versions = [{ n: 1, at: Date.now() - 30 * 864e5, by: 'wife' }];
  }
  s.notices = []; s.guest = id;
  return (guestCache[key] = s);
}

/* ---------- gallery ---------- */
/* what a gallery thumbnail shows of a family: name, first names, vision, values, published mission titles */
function cardOf(s, id, kind) {
  const pub = s.published ? s.missions.filter(m => m.planned) : [];
  return { id, kind, name: s.family.name, who: ['wife', 'husband'].map(r => (s.members[r].joined ? s.members[r].name : '')), since: s.family.startYear,
    horizon: s.vision.horizon || s.family.startYear + 20, vision: s.vision.statement,
    values: [...QUADS, null].flatMap(q => s.values.filter(v => (v.q || null) === q)).map(v => v.name),
    missions: pub.map(m => [m.cls, m.title, endY(m) - s.family.startYear]), building: !s.published };
}
function miniLine(f) {
  const span = Math.max(1, f.horizon - f.since);
  return `<span class="g-line" aria-hidden="true">${f.missions.map(m => `<i style="left:${Math.min(96, Math.max(2, (m[2] / span) * 100))}%"></i>`).join('')}<i class="end"></i></span>`;
}
function gcard(f) {
  const who = f.who.filter(Boolean).map(esc).join(' & '), mine = f.kind === 'own';
  return `<button class="gcard ${mine ? 'own' : ''}" data-act="galleryOpen" data-id="${f.id}" aria-label="${esc(f.name)}. ${mine ? T('Open your roadmap', 'Buka peta jalan Anda') : T('View this roadmap', 'Lihat peta jalan ini')}">
    <span class="g-thumb"><span class="g-over">${T('Family roadmap', 'Peta jalan keluarga')}</span><b>${esc(f.name)}</b>${miniLine(f)}<span class="g-years"><span>${f.since}</span><span>${f.horizon}</span><span>∞</span></span></span>
    <span class="g-top"><span class="duo">${avatar('wife', 'md', f.who[0] || roleLabel('wife'))}${avatar('husband', 'md', f.who[1] || roleLabel('husband'))}</span><span class="g-who"><b>${who}</b><span class="cap">${mine ? T('Your family', 'Keluarga Anda') : T('Example family', 'Keluarga contoh')}</span></span></span>
    <span class="g-vision">${f.vision ? esc(f.vision) : T('No vision written yet.', 'Visi belum ditulis.')}</span>
    <span class="tagrow">${f.values.slice(0, 3).map(v => `<span class="tag">${esc(v)}</span>`).join('')}${f.values.length > 3 ? `<span class="tag">+${f.values.length - 3}</span>` : ''}</span>
    <span class="g-foot"><span>${f.building ? T('Roadmap in progress', 'Peta jalan sedang disusun') : count(f.missions.length, 'mission', 'misi')}</span><span>${mine ? T('Open', 'Buka') : T('View roadmap', 'Lihat peta jalan')} ${icon('arrow', 14)}</span></span>
  </button>`;
}
App.views.gallery = {
  render() {
    const reg = !isVisitor(), listed = state.gallery.listed, named = reg && !!state.family.name.trim();
    const cards = [...(named && listed ? [cardOf(state, 'own', 'own')] : []), cardOf(guestState('santoso'), 'santoso'), ...exampleFamilies().map(f => cardOf(guestState(f.id), f.id))];
    const status = !reg ? `<p class="g-own">${icon('album', 16)}<span>${T('Your family can be here too. It takes a name to begin.', 'Keluarga Anda juga bisa ada di sini. Cukup sebuah nama untuk memulai.')}</span><button class="link" data-act="askFresh">${T('Let’s start yours', 'Ayo mulai milik Anda')}</button></p>`
      : named ? `<p class="g-own ${listed ? '' : 'off'}">${icon(listed ? 'eye' : 'lock', 16)}<span>${listed ? T('Your family is shown in the gallery.', 'Keluarga Anda tampil di galeri.') : T('Your family is hidden from the gallery.', 'Keluarga Anda disembunyikan dari galeri.')}</span><button class="link" data-act="galleryToggle">${listed ? T('Hide it', 'Sembunyikan') : T('Show it', 'Tampilkan')}</button></p>`
      : `<p class="g-own off">${icon('album', 16)}<span>${T('Your family appears here once it has a name.', 'Keluarga Anda muncul di sini setelah punya nama.')}</span><a class="link" href="#family">${T('Set it up', 'Siapkan')}</a></p>`;
    return `<section class="page wide">
      ${head('', T('Family gallery', 'Galeri keluarga'), T('Families × roadmaps', 'Keluarga × peta jalan'), T('Every family that starts a roadmap appears here, unless they choose to hide it. Open one to see its whole journey, then start yours.', 'Setiap keluarga yang memulai peta jalan muncul di sini, kecuali memilih menyembunyikannya. Buka salah satu untuk melihat seluruh perjalanannya, lalu mulai milik Anda.'))}
      ${status}
      <div class="g-grid">${cards.map(gcard).join('')}</div>
      <p class="quiet g-note">${T('The families shown are examples made for this prototype.', 'Keluarga yang ditampilkan adalah contoh yang dibuat untuk prototipe ini.')}</p>
    </section>`;
  }
};
/* another family's roadmap: the same map as your own, with nothing editable */
App.views.view = { render: () => App.views.timeline.render(), mount: r => App.views.timeline.mount(r), leave: () => App.views.timeline.leave(), escape: () => App.views.timeline.escape() };
Object.assign(App.actions, {
  galleryOpen(d) { location.hash = d.id === 'own' ? 'timeline' : 'view-' + d.id; },
  galleryToggle() { state.gallery.listed = !state.gallery.listed; save(); App.render(); toast(state.gallery.listed ? T('Your family is shown in the gallery', 'Keluarga Anda tampil di galeri') : T('Your family is hidden from the gallery', 'Keluarga Anda disembunyikan dari galeri')); }
});

/* ---------- joining from a share link ---------- */
/* An example of a profile the invited partner already has, with missions written before they were invited. */
function persona(role) {
  const mk = (title, c, years, category, importance, w, values, outcome, ms) => ({ title, cls: c, years, category, importance, w: { HARUS: w[0], INGIN: w[1], MAMPU: w[2] }, values, outcome, ms });
  const fin = ['Financial Responsibility', 'Tanggung Jawab Keuangan'], tog = ['Togetherness', 'Kebersamaan'], gen = ['Generosity', 'Kemurahan Hati'], edu = ['Education', 'Pendidikan'], love = ['Love', 'Kasih'], faith = ['Faith', 'Iman'];
  return role === 'husband'
    ? { name: 'Adi', missions: [
        mk(T('Be debt-free and secure', 'Bebas utang dan aman'), 'HARUS', 3, 'finance', 5, [10, 6, 7], [fin], T('No consumer debt and six months of living costs set aside.', 'Tanpa utang konsumtif dan dana darurat enam bulan tersedia.'), [[0, T('Agree one family budget', 'Menyepakati satu anggaran keluarga')], [3, T('Emergency fund complete', 'Dana darurat terpenuhi')]]),
        mk(T('Build our family home', 'Membangun rumah keluarga'), 'INGIN', 4, 'home', 4, [5, 9, 5], [tog, fin], T('A home we own, with a table big enough for everyone.', 'Rumah milik sendiri, dengan meja yang cukup untuk semua.'), [[1, T('Property research', 'Mencari lokasi')], [4, T('Move in', 'Pindah rumah')]]),
        mk(T('Start a family business', 'Memulai usaha keluarga'), 'MAMPU', 5, 'career', 3, [3, 7, 6], [fin, gen], T('A business that supports one salary.', 'Usaha yang menopang satu penghasilan.'), [[2, T('First paying customers', 'Pelanggan pertama')]])] }
    : { name: 'Maya', missions: [
        mk(T('Raise children who love learning', 'Membesarkan anak yang cinta belajar'), 'HARUS', 15, 'education', 5, [9, 7, 6], [edu, faith], T('Each child finishes school curious, capable and kind.', 'Setiap anak lulus dengan rasa ingin tahu, cakap, dan baik hati.'), [[1, T('Choose a school we both believe in', 'Memilih sekolah yang kami berdua yakini')], [15, T('First child enters university', 'Anak pertama masuk universitas')]]),
        mk(T('Sunday is family day', 'Minggu adalah hari keluarga'), 'HARUS', 1, 'family', 4, [8, 8, 9], [tog, love], T('A weekly rhythm the children can count on.', 'Ritme mingguan yang bisa diandalkan anak-anak.'), [[1, T('One full year of unbroken Sundays', 'Setahun penuh tanpa melewatkan Minggu')]]),
        mk(T('See the world together', 'Menjelajah dunia bersama'), 'INGIN', 3, 'travel', 3, [2, 9, 5], [tog, love], T('Shared memories the children will retell.', 'Kenangan bersama yang akan diceritakan ulang.'), [[1, T('First trip abroad as a family', 'Perjalanan pertama ke luar negeri')]])] };
}
function joinMessage(title, text, links) { return `<section class="page join">${head('', title, T('Share link', 'Tautan undangan'), text)}<footer class="page-foot">${links}</footer></section>`; }
App.views.join = {
  render() {
    const inv = state.invite, code = (App.ui.joinCode || '').toLowerCase(), c = state.creator, p = other(c);
    const home = `<a class="btn" href="#timeline">${T('Open the timeline', 'Buka linimasa')}</a><a class="link" href="#gallery">${T('See the family gallery', 'Lihat galeri keluarga')}</a>`;
    if (!inv || inv.code !== code) return joinMessage(T('This link is not from this browser', 'Tautan ini bukan dari peramban ini'), T('In this prototype a share link opens only in the browser where it was created. In the full product it would open the family that invited you.', 'Pada prototipe ini tautan undangan hanya terbuka di peramban tempat dibuatnya. Pada produk penuh, tautan ini membuka keluarga yang mengundang Anda.'), home);
    if (inv.status === 'accepted' || state.members[p].joined) return joinMessage(T('You are already in', 'Anda sudah bergabung'), T('This link has been used. Both partners are in the family workspace.', 'Tautan ini sudah dipakai. Kedua pasangan sudah berada di ruang keluarga.'), home);
    if (inv.status !== 'pending' || Date.now() > inv.expires) return joinMessage(T('This link is no longer valid', 'Tautan ini sudah tidak berlaku'), T('It expired or was revoked. Ask your partner to share a new one.', 'Tautan kedaluwarsa atau dibatalkan. Minta pasangan Anda membagikan yang baru.'), home);
    const have = (App.ui.joinMode || 'have') === 'have', per = persona(p), fam = esc(state.family.name || T('their family', 'keluarganya'));
    return `<section class="page join">
      ${head('', T('You are invited', 'Anda diundang'), `${T('Share link · expires', 'Tautan undangan · berakhir')} ${fmtDate(inv.expires)}`, T(`${esc(nameOf(c))} invited you to join ${fam} as the ${roleLabel(p).toLowerCase()}.`, `${esc(nameOf(c))} mengundang Anda bergabung dengan ${fam} sebagai ${roleLabel(p).toLowerCase()}.`))}
      <div class="join-duo">${avatar(c, 'lg')}<span>&amp;</span>${avatar(p, 'lg')}</div>
      <div class="seg" role="tablist"><button role="tab" aria-selected="${have}" data-act="joinMode" data-m="have">${T('I already have a profile', 'Saya sudah punya profil')}</button><button role="tab" aria-selected="${!have}" data-act="joinMode" data-m="new">${T('I am new here', 'Saya baru di sini')}</button></div>
      <div class="panel join-panel">
        <label class="field"><span>${T('Your name', 'Nama Anda')}</span><input id="joinName" value="${esc(state.members[p].name || (have ? per.name : ''))}" autocomplete="off" maxlength="30"></label>
        ${have ? `<p class="cap">${T('Example profile · these missions come with you', 'Contoh profil · misi ini ikut bersama Anda')}</p>
          <ul class="mlist">${per.missions.map(m => `<li class="mrow"><span class="mrow-main"><span class="mrow-title">${esc(m.title)}</span><span class="mrow-meta">${flag(m.cls)}<span>${esc(catName(m.category))}</span><span class="dur">${yrs(m.years)}</span></span></span></li>`).join('')}</ul>
          <p class="quiet">${T(`Your profile and missions are added to the family as they are. ${esc(nameOf(c))} is notified first, and can view and compare them with their own.`, `Profil dan misi Anda masuk ke keluarga apa adanya. ${esc(nameOf(c))} diberi tahu lebih dulu, dan bisa melihat serta membandingkannya dengan miliknya.`)}</p>`
          : `<p class="quiet">${T('You join with an empty profile and write your missions inside the family. Your drafts stay private until you submit them.', 'Anda bergabung dengan profil kosong dan menulis misi di dalam keluarga. Draf Anda tetap pribadi sampai dikirim.')}</p>`}
      </div>
      <footer class="page-foot"><button class="btn" data-act="joinFamily">${have ? T('Join with my profile', 'Bergabung dengan profil saya') : T('Join the family', 'Bergabung dengan keluarga')}</button><button class="link" data-act="joinDecline">${T('Decline', 'Tolak')}</button></footer>
    </section>`;
  }
};
Object.assign(App.actions, {
  joinMode(d) { App.ui.joinMode = d.m; App.render(); },
  joinDecline() { state.invite.status = 'declined'; notify(state.creator, T('Your invitation was declined. You can share a new link.', 'Undangan Anda ditolak. Anda bisa membagikan tautan baru.'), 'family'); save(); go('family'); toast(T('Invitation declined', 'Undangan ditolak')); },
  joinFamily() {
    const c = state.creator, p = other(c), have = (App.ui.joinMode || 'have') === 'have', name = $('#joinName').value.trim(), mem = state.members[p];
    mem.joined = true; mem.joinedAt = Date.now(); if (name) mem.name = name;
    let n = 0, brought = 0;
    if (have) {
      const s0 = Math.max(state.family.startYear, NOW_YEAR);
      persona(p).missions.forEach(pm => {
        /* their values map onto the family's by name; any the family lacks arrive unplaced, for the couple to sort */
        const ids = pm.values.map(([en, id]) => { let v = state.values.find(x => [en, id].some(k => k.toLowerCase() === x.name.toLowerCase())); if (!v) { v = { id: 'v-' + uid(), name: T(en, id), note: '', q: null }; state.values.push(v); brought++; } return v.id; });
        state.missions.push(newMission(p, { title: pm.title, cls: pm.cls, years: pm.years, category: pm.category, importance: pm.importance, w: pm.w, outcome: pm.outcome, valueIds: ids, column: CLS_COL[pm.cls], startYear: s0, milestones: pm.ms.map(([after, title]) => ({ id: uid(), after, title, done: false })) }));
        n++;
      });
      state.submitted[p] = true;
    }
    state.invite.status = 'accepted';
    if (state.family.nameAuto) state.family.name = autoFamilyName();
    const who = nameOf(p);
    notify(c, have ? T(`${who} joined with ${count(n, 'mission', 'misi')}${brought ? ` and ${count(brought, 'new value', 'nilai baru')}` : ''}. View and compare them with yours.`, `${who} bergabung membawa ${n} misi${brought ? ` dan ${brought} nilai baru` : ''}. Lihat dan bandingkan dengan milik Anda.`) : T(`${who} joined the family.`, `${who} bergabung dengan keluarga.`), have ? 'compare' : 'family');
    setViewer(p); logAct(have ? T(`joined with ${count(n, 'mission', 'misi')}`, `bergabung membawa ${n} misi`) : T('joined the family', 'bergabung dengan keluarga'));
    App.ui.justSubmitted = have ? p : null; save(); go(have ? 'ready' : 'missions'); toast(T(`You are in. ${nameOf(c)} has been notified.`, `Anda sudah bergabung. ${nameOf(c)} sudah diberi tahu.`));
  }
});
