'use strict';
/* Step 06 Family priority review (board) and Step 07 Yearly roadmap planning. */

function card(m) {
  return `<article class="card ${App.ui.landed === m.id ? 'landed' : ''}" data-drag="${m.id}" data-kind="mission" data-act="openMission" data-id="${m.id}" tabindex="0" role="button" aria-label="${esc(m.title)}">
    <span class="grip" data-grip aria-hidden="true">⋮⋮</span>
    <h3>${esc(m.title)}</h3>
    <p class="card-meta">${whoChip(m)}${flag(m.cls)}<span class="dur">${yrs(m.years)}</span></p>
    <p class="card-tags">${tags(liveValues(m))}</p>
    <p class="card-foot"><span class="cap">${T('Importance', 'Kepentingan')} <b>${score(m)}</b></span>${m.movedBy ? `<span class="cap moved">${T('Moved by', 'Dipindah')} ${esc(nameOf(m.movedBy))}</span>` : ''}</p>
  </article>`;
}
function activityList(n) {
  const a = state.activity.slice(0, n);
  return a.length ? `<ul class="activity">${a.map(x => `<li><span class="by by-${x.by}"><i></i>${esc(nameOf(x.by))}</span><span>${esc(x.text)}</span><time>${ago(x.at)}</time></li>`).join('')}</ul>` : `<p class="quiet">${T('No changes yet. Every move is recorded here with the name of who made it.', 'Belum ada perubahan. Setiap perpindahan dicatat di sini beserta nama pelakunya.')}</p>`;
}
App.views.review = {
  render() {
    const o = other(viewer());
    return `<section class="page wide">
      ${head('06', T('Priority review', 'Tinjauan prioritas'), T('Must × want × could × later', 'Harus × ingin × bisa × nanti'), T('Let’s decide what matters most. Drag missions between columns, or open one to edit, combine or discuss it. Nothing is deleted here.', 'Mari tentukan apa yang paling penting. Seret misi antar-kolom, atau buka untuk mengubah, menggabung, atau mendiskusikannya. Tidak ada yang dihapus.'))}
      <div class="board" data-autoscroll>${COL_IDS.map(id => {
        const c = col(id), ms = state.missions.filter(m => m.column === id);
        return `<section class="bcol bcol-${id}" data-drop="col" data-accept="mission" data-col="${id}" aria-label="${c.title}">
          <header>${icon(c.ic, 20)}<h2>${c.title} <span class="cap">${ms.length}</span></h2><p class="quiet">${c.hint}</p></header>
          ${ms.map(card).join('')}<p class="bcol-empty">${ms.length ? '' : T('Drop a mission here', 'Letakkan misi di sini')}</p></section>`;
      }).join('')}</div>
      <div class="cols">
        <div class="col"><h2 class="sec">${T('Recent changes', 'Perubahan terbaru')}</h2>${activityList(6)}</div>
        <div class="col"><h2 class="sec">${T('Working together', 'Bekerja bersama')}</h2>
          <p class="quiet">${T(`You are moving cards as ${esc(nameOf(viewer()))}. To see changes arrive live, open this page in a second tab and switch that tab to ${esc(nameOf(o))}.`, `Anda memindahkan kartu sebagai ${esc(nameOf(viewer()))}. Untuk melihat perubahan secara langsung, buka halaman ini di tab kedua dan ganti ke ${esc(nameOf(o))}.`)}</p></div>
      </div>
      <footer class="page-foot">
        <button class="btn" data-act="reviewDone">${T('Continue to planning', 'Lanjut ke perencanaan')}</button>
        <button class="btn ghost" data-act="reviewSkip">${T('Skip for now', 'Lewati dulu')}</button>
        <a class="link" href="#compare">${T('Back to the comparison', 'Kembali ke perbandingan')}</a>
      </footer>
    </section>`;
  },
  mount() { App.ui.landed = null; }
};
const movedTo = (m, c) => T(`moved “${m.title}” to ${col(c).title}`, `memindahkan “${m.title}” ke ${col(c).title}`);
App.drops.col = ({ id, zone, before }) => {
  const m = M(id), c = zone.dataset.col, from = m.column, a = state.missions;
  a.splice(a.indexOf(m), 1); m.column = c;
  const b = before && M(before); if (b) a.splice(a.indexOf(b), 0, m); else a.push(m);
  m.movedBy = viewer(); App.ui.landed = m.id;
  if (from !== c) logAct(movedTo(m, c));
  save(); App.render();
};
Object.assign(App.actions, {
  reviewDone() { state.review = 'done'; logAct(T('finished the priority review', 'menyelesaikan tinjauan prioritas')); save(); go('plan'); },
  reviewSkip() { if (state.review !== 'done') state.review = 'skipped'; save(); go('plan'); toast(T('Review skipped. Every mission is kept as written.', 'Tinjauan dilewati. Semua misi tetap seperti semula.')); },
  colChanged(d) { const m = M(d.id); m.movedBy = viewer(); logAct(movedTo(m, m.column)); save(); },
  sharedChanged(d) { const m = M(d.id); logAct(m.shared ? T(`made “${m.title}” a shared mission`, `menjadikan “${m.title}” misi bersama`) : T(`returned “${m.title}” to ${nameOf(m.by)}`, `mengembalikan “${m.title}” kepada ${nameOf(m.by)}`)); save(); renderDrawer(); },
  defer(d) { const m = M(d.id); m.column = 'later'; m.movedBy = viewer(); logAct(movedTo(m, 'later')); save(); App.render(); },
  combine(d) {
    const a = M(d.id), b = M($('#combineSel').value); if (!b) { toast(T('Choose a mission to combine with', 'Pilih misi untuk digabung')); return; }
    const join = (x, y) => [x, y].map(s => s.trim()).filter(Boolean).join(' ');
    const start = Math.min(a.startYear, b.startYear), end = Math.max(endY(a), endY(b));
    a.milestones = [...a.milestones.map(s => Object.assign(s, { after: msY(a, s) - start })), ...b.milestones.map(s => Object.assign(s, { after: msY(b, s) - start }))].sort((x, y) => x.after - y.after);
    a.startYear = start; a.years = end - start;
    a.desc = join(a.desc, b.desc); a.outcome = join(a.outcome, b.outcome);
    a.valueIds = [...new Set([...a.valueIds, ...b.valueIds])];
    a.importance = Math.max(a.importance, b.importance); CLS_KEYS.forEach(k => { a.w[k] = Math.max(a.w[k], b.w[k]); });
    if (a.by !== b.by || b.shared) a.shared = true;
    a.merged.push(b.title, ...b.merged); a.notes.push(...b.notes);
    state.missions = state.missions.filter(x => x !== b); state.missions.forEach(x => { if (x.dependsOn === b.id) x.dependsOn = x.id === a.id ? '' : a.id; });
    if (a.planned) touchSchedule(); logAct(T(`combined “${b.title}” into “${a.title}”`, `menggabungkan “${b.title}” ke “${a.title}”`)); save(); App.render(); toast(T('Missions combined', 'Misi digabung'));
  }
});

/* ---------- Step 07: yearly planner ---------- */
function planRange() {
  const y0 = state.family.startYear;
  const y1 = Math.min(y0 + 60, Math.max(y0 + 5, state.vision.horizon || 0, ...state.missions.map(endY)));
  return { y0, y1, n: y1 - y0 + 1 };
}
const yearLoad = (list, y) => list.filter(m => m.status !== 'done' && m.column !== 'later' && m.startYear <= y && endY(m) >= y).length;
function planWarnings() {
  const out = [], { y0, y1 } = planRange(), q = m => `“${esc(m.title)}”`;
  const placed = state.missions.filter(m => m.planned), un = state.missions.filter(m => !m.planned);
  if (un.length) out.push(T(`${count(un.length, 'mission', 'misi')} ${un.length === 1 ? 'has' : 'have'} no year yet: `, `${un.length} misi belum punya tahun: `) + un.slice(0, 3).map(q).join(', ') + (un.length > 3 ? '…' : '.'));
  let run = null; const runs = [];
  for (let y = y0; y <= y1 + 1; y++) { const n = y <= y1 ? yearLoad(placed, y) : 0; if (n > 4) { run = run || { a: y, b: y, max: n }; run.b = y; run.max = Math.max(run.max, n); } else if (run) { runs.push(run); run = null; } }
  runs.forEach(r => out.push(T(`${r.a === r.b ? r.a : r.a + '–' + r.b} carries ${r.max} missions at once. Could one of them start later?`, `${r.a === r.b ? r.a : r.a + '–' + r.b} memuat ${r.max} misi sekaligus. Bisakah salah satunya dimulai belakangan?`)));
  const ends = {}; placed.forEach(m => { if (m.status !== 'done') (ends[endY(m)] = ends[endY(m)] || []).push(m); });
  Object.keys(ends).forEach(y => { if (ends[y].length >= 3) out.push(T(`${ends[y].length} missions finish in ${y}. Completing them all in one year may be a stretch.`, `${ends[y].length} misi berakhir pada ${y}. Menuntaskan semuanya dalam setahun bisa terlalu berat.`)); });
  placed.forEach(m => {
    const bad = m.milestones.filter(s => (s.after || 0) > m.years);
    if (bad.length) out.push(T(`${q(m)} has ${count(bad.length, 'milestone', 'milestone')} later than the ${yrs(m.years).replace('≈ ', '')} it may take.`, `${q(m)} punya ${bad.length} milestone yang melewati perkiraan ${yrs(m.years).replace('± ', '')}.`));
    if (m.status !== 'done' && m.years <= 1 && m.w.MAMPU <= 4) out.push(T(`${q(m)} has a low CAN value (${m.w.MAMPU} of 10) and ${yrs(m.years)} to happen. It may need more time.`, `${q(m)} punya nilai MAMPU rendah (${m.w.MAMPU} dari 10) dan hanya ${yrs(m.years)}. Mungkin perlu waktu lebih.`));
    const dep = m.dependsOn && M(m.dependsOn);
    if (dep && !dep.planned) out.push(T(`${q(m)} depends on ${q(dep)}, which has no year yet.`, `${q(m)} bergantung pada ${q(dep)}, yang belum punya tahun.`));
    else if (dep && dep.status !== 'done' && m.startYear <= endY(dep)) out.push(T(`${q(m)} starts in ${m.startYear}, before ${q(dep)} is finished.`, `${q(m)} mulai pada ${m.startYear}, sebelum ${q(dep)} selesai.`));
  });
  return out;
}
function bar(m, y0, y1) {
  const a = Math.max(y0, Math.min(y1, m.startYear)), b = Math.max(a, Math.min(y1, endY(m))), span = b - a + 1;
  const dep = m.dependsOn && M(m.dependsOn);
  return `<div class="prow"><button class="pbar pbar-${m.column} ${m.status === 'done' ? 'is-done' : ''}" style="grid-column:${a - y0 + 1} / ${b - y0 + 2}" data-drag="${m.id}" data-kind="mission" data-act="openMission" data-id="${m.id}" aria-label="${esc(m.title)}, ${yrs(m.years)}">
      <span class="bar-t"><span class="grip" data-grip aria-hidden="true">⋮⋮</span><b>${esc(m.title)}</b><span class="dur">${yrs(m.years)}</span>${whoChip(m)}${flag(m.cls)}${m.status === 'done' ? `<span class="cap">${status('done')}</span>` : ''}${dep ? `<span class="cap dep">${T('after', 'setelah')} ${esc(dep.title)}</span>` : ''}</span>
      <span class="bar-line">${m.milestones.filter(s => msY(m, s) >= a && msY(m, s) <= b).map(s => `<i class="${s.done ? 'done' : ''}" style="left:${((msY(m, s) - a + 0.5) / span) * 100}%" title="${esc(s.title)}"></i>`).join('')}<i class="end"></i></span>
    </button></div>`;
}
App.views.plan = {
  render() {
    const v = viewer(), { y0, y1, n } = planRange(), years = Array.from({ length: n }, (_, i) => y0 + i);
    const order = { must: 0, want: 1, could: 2, later: 3 };
    const placed = state.missions.filter(m => m.planned).sort((a, b) => order[a.column] - order[b.column] || a.startYear - b.startYear);
    const un = state.missions.filter(m => !m.planned), warns = planWarnings();
    const both = state.confirm.wife && state.confirm.husband, live = state.published && !state.dirty;
    return `<section class="page wide">
      ${head('07', T('Create our roadmap', 'Susun peta jalan kita'), T('Missions × years', 'Misi × tahun'), state.review === 'skipped' ? T('You skipped the priority review, and every mission is still here. Drag each one onto the year it should begin.', 'Anda melewati tinjauan prioritas, dan semua misi tetap ada. Seret tiap misi ke tahun mulainya.') : T('Drag each mission onto the year it should begin. Its length follows from the years it may take.', 'Seret tiap misi ke tahun mulainya. Panjangnya mengikuti perkiraan lama misi.'))}
      <div class="tray" data-drop="tray" data-accept="mission">
        <p class="cap sub">${T('Not yet placed', 'Belum ditempatkan')} · ${un.length}</p>
        ${un.length ? `<div class="chips">${un.map(m => `<button class="chip" data-drag="${m.id}" data-kind="mission" data-act="openMission" data-id="${m.id}"><span class="grip" data-grip aria-hidden="true">⋮⋮</span><b>${esc(m.title)}</b><span class="dur">${yrs(m.years)}</span></button>`).join('')}</div><button class="link" data-act="placeAll">${T('Place all at their start year', 'Tempatkan semua di tahun mulainya')}</button>` : `<p class="quiet">${T('Every mission has a place in time. Drag one back here to take it off the roadmap.', 'Semua misi sudah punya tempat. Seret kembali ke sini untuk melepasnya dari peta jalan.')}</p>`}
      </div>
      <div class="planner" id="planner" data-autoscroll tabindex="0" aria-label="${T('Year planner', 'Perencana tahunan')}">
        <div class="pgrid" id="pgrid" style="--n:${n}" data-drop="plan" data-accept="mission">
          <div class="phl" id="phl"></div>
          <div class="pyears">${years.map(y => `<span class="${y === NOW_YEAR ? 'now' : ''}">${y}</span>`).join('')}</div>
          ${placed.length ? placed.map(m => bar(m, y0, y1)).join('') : `<p class="pempty">${T('Drag a mission from above onto a year to begin.', 'Seret misi dari atas ke salah satu tahun untuk memulai.')}</p>`}
          <div class="pload"><span class="pload-l cap">${T('Missions under way', 'Misi berjalan')}</span>${years.map(y => { const c = yearLoad(placed, y); return `<span class="${c > 4 ? 'high' : ''}">${c || ''}</span>`; }).join('')}</div>
        </div>
      </div>
      <div class="cols">
        <div class="col">
          <h2 class="sec">${T('Worth a second look', 'Perlu dilihat lagi')}</h2>
          ${warns.length ? `<ul class="warns">${warns.map(w => `<li>${w}</li>`).join('')}</ul><p class="quiet">${T('These are observations, not rules. You can publish with any of them open.', 'Ini hanya pengamatan, bukan aturan. Anda tetap bisa menerbitkan.')}</p>` : `<p class="ok-line"><i></i>${T('Nothing stands out. The years look balanced.', 'Tidak ada yang menonjol. Tahun-tahunnya terlihat seimbang.')}</p>`}
        </div>
        <div class="col">
          <h2 class="sec">${T('Confirm together', 'Setujui bersama')}</h2>
          ${state.dirty ? `<p class="warn-line">${T(`The roadmap changed after version ${state.versions.length}. Both of you confirm again to publish the changes.`, `Peta jalan berubah setelah versi ${state.versions.length}. Keduanya menyetujui lagi untuk menerbitkan perubahan.`)}</p>` : ''}
          ${['wife', 'husband'].map(r => { const c = state.confirm[r]; return `<div class="conf ${c ? 'yes' : ''}">${avatar(r, 'md')}<span class="conf-n"><b>${esc(nameOf(r))}</b><span class="cap">${c ? T('Confirmed', 'Disetujui') : T('Not confirmed yet', 'Belum disetujui')}</span></span>${r === v ? `<button class="btn ghost sm" data-act="confirmPlan" ${placed.length ? '' : 'disabled'}>${c ? T('Withdraw', 'Tarik') : T('Confirm this roadmap', 'Setujui peta jalan')}</button>` : `<button class="link" data-act="switchViewer" data-role="${r}">${T('Switch to', 'Ganti ke')} ${esc(nameOf(r))}</button>`}</div>`; }).join('')}
        </div>
      </div>
      <footer class="page-foot">
        ${live && both ? `<a class="btn" href="#timeline">${T('Open the family timeline', 'Buka linimasa keluarga')}</a><span class="why">${T('Version', 'Versi')} ${state.versions.length} ${T('is published.', 'sudah terbit.')}</span>`
          : `<button class="btn" data-act="publish" ${both && placed.length ? '' : 'disabled'}>${state.published ? T('Publish version ', 'Terbitkan versi ') + (state.versions.length + 1) : T('Publish to the family timeline', 'Terbitkan ke linimasa keluarga')}</button>${both ? '' : `<span class="why">${T('Both partners confirm before the roadmap is published.', 'Kedua pasangan menyetujui sebelum peta jalan terbit.')}</span>`}`}
        <a class="link" href="#review">${T('Back to priorities', 'Kembali ke prioritas')}</a>
      </footer>
    </section>`;
  },
  mount(root) { const p = $('#planner', root); if (App.ui.planScroll) p.scrollLeft = App.ui.planScroll; p.addEventListener('scroll', () => { App.ui.planScroll = p.scrollLeft; }, { passive: true }); },
  leave() { App.ui.planScroll = 0; }
};
function planYearAt(zone, x) { const { y0, n } = planRange(), cw = parseFloat(getComputedStyle(zone).getPropertyValue('--cw')) || 92, r = zone.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.floor((x - r.left) / cw))); return { year: y0 + i, i, cw }; }
App.hovers.plan = (zone, e) => { const { i, cw } = planYearAt(zone, e.clientX); $('#phl').style.transform = `translateX(${i * cw}px)`; };
/* dropping a mission on a year sets when it begins; milestones travel with it */
App.drops.plan = ({ id, zone, x }) => {
  const m = M(id), { year } = planYearAt(zone, x), was = m.planned, moved = year !== m.startYear;
  m.startYear = year; m.planned = true;
  if (!was || moved) { touchSchedule(); logAct(T(`${was ? 'moved' : 'placed'} “${m.title}” to begin in ${year}`, `${was ? 'memindahkan' : 'menempatkan'} “${m.title}” untuk mulai pada ${year}`)); }
  save(); App.render();
};
App.drops.tray = ({ id }) => { const m = M(id); if (!m.planned) return; m.planned = false; touchSchedule(); logAct(T(`took “${m.title}” off the roadmap`, `melepas “${m.title}” dari peta jalan`)); save(); App.render(); };
Object.assign(App.actions, {
  placeAll() { state.missions.forEach(m => { m.planned = true; }); touchSchedule(); logAct(T('placed every mission at its start year', 'menempatkan semua misi di tahun mulainya')); save(); App.render(); },
  confirmPlan() { const v = viewer(); state.confirm[v] = !state.confirm[v]; if (state.confirm[v]) { logAct(T('confirmed the roadmap', 'menyetujui peta jalan')); if (!state.confirm[other(v)]) notify(other(v), T(`${nameOf(v)} confirmed the roadmap. Yours is the confirmation it still needs.`, `${nameOf(v)} menyetujui peta jalan. Tinggal persetujuan Anda.`), 'plan'); } save(); App.render(); },
  publish() {
    if (!(state.confirm.wife && state.confirm.husband)) return;
    const n = state.versions.length + 1;
    state.published = true; state.dirty = false; state.versions.push({ n, at: Date.now(), by: viewer() });
    logAct(T('published version ', 'menerbitkan versi ') + n); notify(other(viewer()), T(`${nameOf(viewer())} published version ${n} of the roadmap.`, `${nameOf(viewer())} menerbitkan versi ${n} peta jalan.`), 'timeline'); App.ui.intro = true; App.ui.tl = null; save(); go('timeline'); toast(T(`Version ${n} is on the family timeline`, `Versi ${n} sudah ada di linimasa keluarga`));
  }
});
