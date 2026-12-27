'use strict';
/* Step 03 Individual missions, the mission detail drawer, and the optional 3D diagram. */

const THREE_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

function missionRow(m) {
  return `<li class="mrow"><button class="mrow-main" data-act="openMission" data-id="${m.id}">
      <span class="mrow-title">${esc(m.title || T('Untitled mission', 'Misi tanpa judul'))}</span>
      <span class="mrow-meta">${flag(m.cls)}<span>${esc(catName(m.category))}</span><span class="dur">${yrs(m.years)}</span></span>
    </button>${alignPips(alignment(m))}</li>`;
}
function missionsFoot() {
  const v = viewer(), mine = missionsBy(v), submit = T('Submit my missions for alignment', 'Kirim misi saya untuk diselaraskan');
  if (state.compared) return `<a class="btn" href="#${(nextStep() || { id: 'timeline' }).id}">${T('Continue where you left off', 'Lanjutkan dari yang terakhir')}</a><span class="why">${T('The review has started. Missions are now edited together.', 'Tinjauan sudah dimulai. Misi kini diubah bersama.')}</span>`;
  if (state.submitted[v]) return `<a class="btn" href="#ready">${T('See who is ready', 'Lihat siapa yang siap')}</a><button class="link" data-act="reopen">${T('Reopen and revise my missions', 'Buka kembali dan perbaiki misi saya')}</button>`;
  return mine.length
    ? `<button class="btn" data-act="submitMissions">${submit}</button><span class="why">${count(mine.length, 'mission', 'misi')} · ${T('only you can see them until you submit.', 'hanya Anda yang bisa melihatnya sampai dikirim.')}</span>`
    : `<button class="btn" disabled>${submit}</button><span class="why">${T('Write at least one mission first.', 'Tulis minimal satu misi dahulu.')}</span>`;
}
App.views.missions = {
  render() {
    const v = viewer(), o = other(v), mine = missionsBy(v), theirs = missionsBy(o);
    const locked = state.submitted[v] && !state.compared;
    return `<section class="page">
      ${head('03', T('Individual missions', 'Misi pribadi'), `${esc(nameOf(v))} · ${T('must × want × can', 'harus × ingin × mampu')}`, T('Write what you want for this family in your own words. Your drafts stay private until you submit them for alignment.', 'Tulis apa yang Anda inginkan untuk keluarga ini dengan kata-kata sendiri. Draf Anda tetap pribadi sampai dikirim untuk diselaraskan.'))}
      ${state.vision.statement.trim() ? `<blockquote class="vision-quote"><span class="cap">${T('Our vision', 'Visi kami')}${state.vision.horizon ? ' · ' + state.vision.horizon : ''}</span>${esc(state.vision.statement)}</blockquote>` : ''}
      <div class="cols wide-left">
        <div class="col">
          <div class="sec-row"><h2 class="sec">${state.submitted[v] ? T('Submitted', 'Terkirim') : T('Drafts', 'Draf')} · ${mine.length}</h2>${locked ? '' : `<button class="btn ghost sm" data-act="newMission">${T('New mission', 'Misi baru')}</button>`}</div>
          ${mine.length ? `<ul class="mlist">${mine.map(missionRow).join('')}</ul>` : `<div class="empty"><p>${T('No missions yet.', 'Belum ada misi.')}</p><p class="quiet">${T('Start with the one thing that must happen for your family, then add what you hope for.', 'Mulai dari satu hal yang harus terjadi bagi keluarga Anda, lalu tambahkan harapan Anda.')}</p><button class="btn sm" data-act="newMission">${T('Write your first mission', 'Tulis misi pertama Anda')}</button></div>`}
          <div class="sec-row"><h2 class="sec">${T('Missions of', 'Misi')} ${esc(nameOf(o))}</h2></div>
          ${!state.members[o].joined ? `<p class="quiet">${T('Your partner has not joined yet.', 'Pasangan Anda belum bergabung.')} <a class="link" href="#family">${T('Invite your partner', 'Undang pasangan Anda')}</a></p>`
            : state.submitted[o] ? `<ul class="mlist">${theirs.map(missionRow).join('')}</ul>`
            : `<p class="private">${icon('lock', 16)}${esc(nameOf(o))} ${T('is writing privately. You will see these missions once they are submitted.', 'sedang menulis secara pribadi. Anda akan melihat misinya setelah dikirim.')}</p>`}
        </div>
        <div class="col panel">
          <h2 class="sec">${T('Three ways to flag a mission', 'Tiga cara menandai misi')}</h2>
          <table class="cls-table"><thead><tr><th>${T('Flag', 'Tanda')}</th><th>${T('Meaning', 'Arti')}</th><th>${T('Example', 'Contoh')}</th></tr></thead><tbody>
            ${CLS_KEYS.map(k => `<tr><td>${flag(k)}</td><td><b>${cls(k).mean}</b><br><span class="quiet">${cls(k).q}</span></td><td>${cls(k).eg}</td></tr>`).join('')}
          </tbody></table>
          <p class="quiet">${T('A mission has one flag, and a value from 0 to 10 for each of the three. You can adjust the values at any time as your thinking changes.', 'Satu misi punya satu tanda, dan nilai 0 sampai 10 untuk ketiganya. Nilai bisa diubah kapan saja.')}</p>
        </div>
      </div>
      <footer class="page-foot">${missionsFoot()}</footer>
    </section>`;
  }
};

Object.assign(App.actions, {
  newMission() {
    const m = newMission(viewer(), {});
    state.missions.push(m); save();
    App.ui.drawer = { type: 'mission', id: m.id }; App.ui.focus = '#mi-title'; App.render();
  },
  submitMissions() {
    const v = viewer(), mine = missionsBy(v), bad = mine.find(m => !m.title.trim());
    if (bad) { App.ui.drawer = { type: 'mission', id: bad.id }; App.ui.focus = '#mi-title'; App.render(); toast(T('Give every mission a title before you submit', 'Beri judul setiap misi sebelum mengirim')); return; }
    mine.forEach(m => { m.column = CLS_COL[m.cls]; });
    state.submitted[v] = true; App.ui.justSubmitted = v; logAct(T('submitted ', 'mengirim ') + count(mine.length, 'mission', 'misi'));
    if (state.members[other(v)].joined) notify(other(v), T(`${nameOf(v)} submitted ${count(mine.length, 'mission', 'misi')}. View and compare them.`, `${nameOf(v)} mengirim ${mine.length} misi. Lihat dan bandingkan.`), 'compare');
    save(); go('ready');
  },
  reopen() { const v = viewer(); if (state.compared) return; state.submitted[v] = false; save(); go('missions'); toast(T('Your missions are private drafts again', 'Misi Anda kembali menjadi draf pribadi')); },
  setCls(d) { const m = M(d.id); m.cls = d.cls; if (!state.compared) m.column = CLS_COL[d.cls]; save(); renderDrawer(); },
  setImp(d) { M(d.id).importance = Number(d.n); save(); renderDrawer(); },
  missionVal(d) { const a = M(d.id).valueIds, i = a.indexOf(d.val); i < 0 ? a.push(d.val) : a.splice(i, 1); save(); renderDrawer(); },
  stepAdd(d) { const m = M(d.id), x = { id: uid(), after: m.years, title: '', done: false }; m.milestones.push(x); save(); renderDrawer(); $('#ms-' + x.id + '-t')?.focus(); },
  stepDel(d) { const m = M(d.id); m.milestones = m.milestones.filter(x => x.id !== d.ms); if (m.planned) touchSchedule(); save(); renderDrawer(); },
  missionDelete(d) {
    if (App.ui.confirmDel !== d.id) { App.ui.confirmDel = d.id; renderDrawer(); return; }
    state.missions = state.missions.filter(m => m.id !== d.id); state.missions.forEach(m => { if (m.dependsOn === d.id) m.dependsOn = ''; });
    App.ui.confirmDel = null; App.ui.drawer = null; save(); App.render(); toast(T('Mission deleted', 'Misi dihapus'));
  },
  open3d(d) { open3d(d.id); }
});

/* ---------- mission drawer ---------- */
function alignBox(m) {
  const a = alignment(m), rows = [['vision', T('Family vision', 'Visi keluarga')], ['values', T('Family values', 'Nilai keluarga')], ['importance', T('Personal importance', 'Kepentingan pribadi')], ['feasibility', T('Feasibility', 'Kelayakan')], ['year', T('Time', 'Waktu')]];
  return `<p class="align-total">${alignPips(a)}<strong>${a.label}</strong><span class="cap">${a.total} / 100</span></p>
    <ul class="align-rows">${rows.map(([k, l]) => `<li><span>${l}</span><span class="bar"><i style="width:${Math.round(a.parts[k] * 100)}%"></i></span></li>`).join('')}</ul>`;
}
function durText(m) { return `${yrs(m.years)} · ${T('starting', 'mulai')} ${m.startYear}`; }
App.drawers.mission = d => {
  const m = M(d.id); if (!m) return '';
  const v = viewer(), ro = App.ui.readonly, collab = state.compared && !ro, mine = m.by === v;
  const editable = !ro && (collab || (mine && !state.submitted[v]));
  const dis = editable ? '' : 'disabled', p = 'missions.' + m.id + '.';
  const sched = m.planned ? 'data-sched' : '';
  const others = state.missions.filter(x => x.id !== m.id);
  const note = ro ? `<p class="lock-note">${T('You are viewing the roadmap of', 'Anda sedang melihat peta jalan')} ${esc(state.family.name)}. ${T('Its missions are read-only.', 'Misinya hanya untuk dilihat.')}</p>` : editable ? '' : mine ? `<p class="lock-note">${T('Submitted.', 'Terkirim.')} <button class="link" data-act="reopen">${T('Reopen your submission', 'Buka kembali kiriman Anda')}</button> ${T('to edit it.', 'untuk mengubahnya.')}</p>` : `<p class="lock-note">${T('This mission belongs to', 'Misi ini milik')} ${esc(nameOf(m.by))}. ${T('You can edit it together once the review begins.', 'Bisa diubah bersama setelah tinjauan dimulai.')}</p>`;
  return `<div class="dr">
    <header class="dr-head"><p class="kicker">${T('Mission', 'Misi')} · ${collab || ro ? status(m.status) : state.submitted[m.by] ? T('Submitted', 'Terkirim') : T('Private draft', 'Draf pribadi')}</p>${whoChip(m)}<button class="ic x" data-act="closeDrawer" aria-label="${T('Close', 'Tutup')}">×</button></header>
    ${note}
    <label class="field"><span>${T('Mission title', 'Judul misi')}</span><input id="mi-title" class="big" data-bind="${p}title" value="${esc(m.title)}" placeholder="${T('What do you want to see happen?', 'Apa yang ingin Anda wujudkan?')}" autocomplete="off" maxlength="80" ${dis}></label>
    <label class="field"><span>${T('Description', 'Deskripsi')}</span><textarea id="mi-desc" data-bind="${p}desc" rows="3" placeholder="${T('Why this matters, in a few sentences', 'Mengapa ini penting, dalam beberapa kalimat')}" maxlength="500" ${dis}>${esc(m.desc)}</textarea></label>
    <div class="frow">
      <label class="field"><span>${T('Category', 'Kategori')}</span><select id="mi-cat" data-bind="${p}category" ${dis}>${CATEGORIES.map(c => `<option value="${c.id}" ${c.id === m.category ? 'selected' : ''}>${T(c.en, c.id_)}</option>`).join('')}</select></label>
      <label class="field yr"><span>${T('Years it may take', 'Perkiraan lama (tahun)')}</span><input id="mi-years" type="number" min="0" max="80" data-bind="${p}years" ${sched} value="${m.years}" ${dis}></label>
      <label class="field yr"><span>${T('Start year', 'Tahun mulai')}</span><input id="mi-start" type="number" min="1950" max="2150" data-bind="${p}startYear" ${sched} value="${m.startYear}" ${dis}></label>
    </div>
    <p class="cap dur-line" id="mi-dur">${durText(m)}</p>

    <h3 class="sec">${T('Classification', 'Klasifikasi')}</h3>
    <div class="cls">${CLS_KEYS.map(k => `<div class="cls-row ${m.cls === k ? 'on' : ''}">
        <button class="cls-pick" data-act="setCls" data-id="${m.id}" data-cls="${k}" aria-pressed="${m.cls === k}" ${dis}>${flag(k)}<span>${cls(k).q}</span></button>
        <label class="range"><span class="sr">${cls(k).label}</span><input id="mi-w-${k}" type="range" min="0" max="10" data-bind="${p}w.${k}" data-out="mi-wo-${k}" value="${m.w[k]}" ${dis}><output id="mi-wo-${k}">${m.w[k]}</output></label>
        <p class="quiet">${cls(k).hint}</p></div>`).join('')}</div>

    <h3 class="sec">${T('Personal importance', 'Kepentingan pribadi')}</h3>
    <div class="seg imp">${[1, 2, 3, 4, 5].map(n => `<button data-act="setImp" data-id="${m.id}" data-n="${n}" aria-pressed="${m.importance === n}" ${dis}>${n}</button>`).join('')}</div>
    <p class="quiet">${T('1 would be nice · 5 matters deeply to me', '1 sekadar ingin · 5 sangat berarti bagi saya')}</p>

    <h3 class="sec">${T('Family values it serves', 'Nilai keluarga yang didukung')}</h3>
    <div class="tagrow">${orderedValues().map(x => `<button class="tag ${m.valueIds.includes(x.id) ? 'on' : ''}" data-act="missionVal" data-id="${m.id}" data-val="${x.id}" aria-pressed="${m.valueIds.includes(x.id)}" ${dis}>${esc(x.name)}</button>`).join('')}</div>

    <label class="field gap-top"><span>${T('Expected outcome', 'Hasil yang diharapkan')}</span><textarea id="mi-outcome" data-bind="${p}outcome" rows="2" placeholder="${T('How will you know it happened?', 'Bagaimana Anda tahu ini sudah tercapai?')}" maxlength="300" ${dis}>${esc(m.outcome)}</textarea></label>

    <h3 class="sec">${T('Milestones', 'Milestone')} <em>${T('optional', 'opsional')}</em></h3>
    ${m.milestones.length ? `<ul class="steps-edit">${m.milestones.map(x => `<li>
        ${collab ? `<input id="ms-${x.id}-d" type="checkbox" aria-label="${T('Done', 'Selesai')}" data-bind="${p}milestones.${x.id}.done" ${x.done ? 'checked' : ''}>` : ''}
        <label class="after"><span>${T('after', 'setelah')}</span><input id="ms-${x.id}-y" type="number" min="0" max="80" aria-label="${T('Years after the start', 'Tahun setelah mulai')}" data-bind="${p}milestones.${x.id}.after" ${sched} value="${x.after ?? 0}" ${dis}><span>${T('yr', 'thn')}</span></label>
        <input id="ms-${x.id}-t" aria-label="${T('Milestone', 'Milestone')}" data-bind="${p}milestones.${x.id}.title" value="${esc(x.title)}" placeholder="${T('What happens', 'Apa yang terjadi')}" autocomplete="off" maxlength="80" ${dis}>
        <button class="ic" data-act="stepDel" data-id="${m.id}" data-ms="${x.id}" aria-label="${T('Remove milestone', 'Hapus milestone')}" ${dis}>×</button></li>`).join('')}</ul>` : ''}
    ${editable ? `<button class="link" data-act="stepAdd" data-id="${m.id}">+ ${T('Add a milestone', 'Tambah milestone')}</button>` : ''}

    <h3 class="sec">${T('Alignment with the family vision', 'Keselarasan dengan visi keluarga')}</h3>
    <div class="align-box" id="alignBox">${alignBox(m)}</div>

    ${collab ? `<h3 class="sec">${T('Planning together', 'Merencanakan bersama')}</h3>
      <div class="frow two">
        <label class="field"><span>${T('Priority', 'Prioritas')}</span><select id="mi-col" data-bind="${p}column" data-change="colChanged" data-id="${m.id}">${COL_IDS.map(c => `<option value="${c}" ${c === m.column ? 'selected' : ''}>${col(c).title}</option>`).join('')}</select></label>
        <label class="field"><span>Status</span><select id="mi-status" data-bind="${p}status">${STATUS_KEYS.map(k => `<option value="${k}" ${k === m.status ? 'selected' : ''}>${status(k)}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>${T('Depends on', 'Bergantung pada')}</span><select id="mi-dep" data-bind="${p}dependsOn" ${sched}><option value="">${T('Nothing', 'Tidak ada')}</option>${others.map(x => `<option value="${x.id}" ${x.id === m.dependsOn ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>
      <label class="check"><input id="mi-shared" type="checkbox" data-bind="${p}shared" data-change="sharedChanged" data-id="${m.id}" ${m.shared ? 'checked' : ''}> ${T('A shared mission that belongs to both of us', 'Misi bersama milik kami berdua')}</label>
      ${m.merged.length ? `<p class="quiet">${T('Includes', 'Mencakup')}: ${m.merged.map(esc).join(', ')}</p>` : ''}
      <div class="frow end"><label class="field"><span>${T('Combine with a similar mission', 'Gabungkan dengan misi serupa')}</span><select id="combineSel"><option value="">${T('Choose a mission', 'Pilih misi')}</option>${others.map(x => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select></label><button class="btn ghost sm" data-act="combine" data-id="${m.id}">${T('Combine', 'Gabung')}</button></div>
      <h3 class="sec">${T('Discussion', 'Diskusi')}</h3>${thread(m.notes, m.id)}
      ${m.movedBy ? `<p class="cap">${T('Last moved by', 'Terakhir dipindah oleh')} ${esc(nameOf(m.movedBy))}</p>` : ''}` : ''}

    <footer class="dr-foot">
      <button class="btn ghost sm" data-act="open3d" data-id="${m.id}">${T('View in 3D', 'Lihat 3D')}</button>
      ${collab && m.column !== 'later' ? `<button class="link" data-act="defer" data-id="${m.id}">${T('Defer to Later', 'Tunda ke Nanti')}</button>` : ''}
      ${editable ? `<button class="link danger" data-act="missionDelete" data-id="${m.id}">${App.ui.confirmDel === m.id ? T('Delete for good?', 'Hapus permanen?') : T('Delete mission', 'Hapus misi')}</button>` : ''}
      <button class="btn sm" data-act="closeDrawer">${T('Done', 'Selesai')}</button>
    </footer>
  </div>`;
};
App.drawers.missionLive = (d) => { const m = M(d.id); if (!m) return; const b = $('#alignBox'); if (b) b.innerHTML = alignBox(m); const t = $('#mi-dur'); if (t) t.textContent = durText(m); };

/* ---------- 3D mission diagram (Three.js, loaded only when opened) ---------- */
App.modals.m3d = d => {
  const m = M(d.id);
  return `<div class="modal-box m3d">
    <header class="dr-head"><div><p class="kicker">${T('Mission in three layers', 'Misi dalam tiga lapisan')}</p><h2>${esc(m.title || T('Untitled mission', 'Misi tanpa judul'))}</h2></div><button class="ic x" data-act="closeModal" aria-label="${T('Close', 'Tutup')}">×</button></header>
    <div class="m3d-grid">
      <div class="m3d-stage" id="m3dStage"><div class="m3d-labels" id="m3dLabels"></div>
        <p class="m3d-hint cap">${T('Drag to rotate · scroll to zoom', 'Seret untuk memutar · gulir untuk memperbesar')}</p>
        <div class="m3d-zoom"><button class="ic" data-act="m3dZoom" data-d="1" aria-label="${T('Zoom out', 'Perkecil')}">−</button><button class="ic" data-act="m3dZoom" data-d="-1" aria-label="${T('Zoom in', 'Perbesar')}">+</button></div></div>
      <aside class="m3d-side">
        <ol class="layers">${CLS_KEYS.map(k => `<li class="${m.cls === k ? 'on' : ''}"><span class="cap">${cls(k).layer}</span>${flag(k)}<span class="bar"><i style="width:${m.w[k] * 10}%"></i></span><b>${m.w[k]}</b></li>`).join('')}</ol>
        <div id="m3dInfo" class="m3d-info"><p class="quiet">${T('Select a point in the diagram to read it. The blue centre is the mission. Navy points are family values. Grey points are the outcome and milestones.', 'Pilih titik pada diagram untuk membacanya. Pusat biru adalah misi. Titik biru tua adalah nilai keluarga. Titik abu-abu adalah hasil dan milestone.')}</p></div>
      </aside>
    </div></div>`;
};
App.modals.m3dClose = () => { const g = App.ui.m3d; if (!g) return; cancelAnimationFrame(g.raf); removeEventListener('resize', g.onResize); g.renderer.dispose(); App.ui.m3d = null; };
App.actions.m3dZoom = d => { const g = App.ui.m3d; if (g) { g.dist = Math.max(5, Math.min(20, g.dist + Number(d.d) * 1.4)); g.auto = false; } };
App.actions.m3dPick = d => { const g = App.ui.m3d; if (!g) return; const n = g.nodes[Number(d.i)]; $$('#m3dLabels button').forEach((b, i) => b.classList.toggle('on', i === Number(d.i))); $('#m3dInfo').innerHTML = `<p class="cap">${esc(n.kind)}</p><h3>${esc(n.label)}</h3>${n.text ? `<p>${esc(n.text)}</p>` : ''}`; };

async function open3d(id) {
  App.ui.modal = { type: 'm3d', id }; renderModal(true);
  try { await loadScript(THREE_LIB); if (App.ui.modal && App.ui.modal.id === id) build3d(M(id)); }
  catch (e) { const s = $('#m3dStage'); if (s) s.innerHTML = `<p class="empty">${T('The 3D view could not load. Check your connection and try again. Everything else works without it.', 'Tampilan 3D gagal dimuat. Periksa koneksi lalu coba lagi. Fitur lain tetap berjalan.')}</p>`; }
}
function build3d(m) {
  const T3 = window.THREE, stage = $('#m3dStage'), labels = $('#m3dLabels');
  const INK = 0x13213c, BLUE = 0x1f5bce, GREY = 0x7b8494;
  let renderer;
  try { renderer = new T3.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { stage.innerHTML = `<p class="empty">${T('This browser cannot draw the 3D view.', 'Peramban ini tidak dapat menampilkan 3D.')}</p>`; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  stage.insertBefore(renderer.domElement, stage.firstChild);
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(36, 1, 0.1, 100), root = new T3.Group();
  scene.add(root); root.rotation.x = 0.42;
  const mat = (c, o = 1) => new T3.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });
  const nodes = [];
  const addNode = (parent, pos, r, color, info) => { const s = new T3.Mesh(new T3.SphereGeometry(r, 20, 14), mat(color)); s.position.copy(pos); parent.add(s); nodes.push(Object.assign({ obj: s }, info)); return s; };
  addNode(root, new T3.Vector3(), 0.36, BLUE, { kind: T('Mission objective', 'Tujuan misi'), label: m.title || T('Untitled mission', 'Misi tanpa judul'), text: m.desc, core: true });

  const radius = { HARUS: 1.35, INGIN: 2.2, MAMPU: 3.05 }, tilt = { HARUS: [0, 0], INGIN: [0.42, 0.2], MAMPU: [-0.3, -0.26] }, groups = {};
  CLS_KEYS.forEach(k => {
    const g = new T3.Group(), w = m.w[k] / 10; g.rotation.set(Math.PI / 2 + tilt[k][0], 0, tilt[k][1]);
    g.add(new T3.Mesh(new T3.TorusGeometry(radius[k], 0.005 + 0.02 * w, 8, 180), mat(INK, 0.22 + 0.78 * w)));
    root.add(g); groups[k] = g;
    const a = { HARUS: 2.4, INGIN: 4.1, MAMPU: 5.6 }[k];
    addNode(g, new T3.Vector3(Math.cos(a) * radius[k], Math.sin(a) * radius[k], 0), 0.045, INK, { kind: cls(k).layer, label: `${cls(k).label} · ${m.w[k]}/10`, text: cls(k).q + ' ' + cls(k).hint, tag: true });
  });
  const spoke = (g, pos, o) => { const geo = new T3.BufferGeometry().setFromPoints([new T3.Vector3(), pos]); g.add(new T3.Line(geo, new T3.LineBasicMaterial({ color: INK, transparent: true, opacity: o }))); };
  /* connecting nodes: family values sit on the layer of the mission's own flag */
  const vals = liveValues(m), home = groups[m.cls], hr = radius[m.cls];
  vals.forEach((id, i) => { const a = (i / Math.max(vals.length, 1)) * Math.PI * 2 + 0.5, pos = new T3.Vector3(Math.cos(a) * hr, Math.sin(a) * hr, 0); spoke(home, pos, 0.45); const val = state.values.find(x => x.id === id); addNode(home, pos, 0.11, INK, { kind: T('Family value', 'Nilai keluarga'), label: val.name, text: val.note }); });
  /* supporting nodes: outcome and milestones on the outer orbit */
  const sup = [];
  if (m.outcome.trim()) sup.push({ kind: T('Expected outcome', 'Hasil yang diharapkan'), label: T('Outcome', 'Hasil'), text: m.outcome });
  m.milestones.forEach(x => sup.push({ kind: `${T('Milestone', 'Milestone')} · ${T('after', 'setelah')} ${yrsShort(x.after || 0)}`, label: x.title || T('Milestone', 'Milestone'), text: x.done ? T('Done', 'Selesai') : '' }));
  const or = radius.MAMPU + 0.75, orbit = new T3.Group(); orbit.rotation.set(Math.PI / 2 + 0.12, 0, 0.5); root.add(orbit);
  sup.forEach((n, i) => { const a = (i / sup.length) * Math.PI * 2 + 1.1, pos = new T3.Vector3(Math.cos(a) * or, Math.sin(a) * or, 0); spoke(orbit, pos, 0.14); addNode(orbit, pos, 0.075, GREY, n); });

  labels.innerHTML = nodes.map((n, i) => `<button class="${n.core ? 'core' : n.tag ? 'ring' : ''}" data-act="m3dPick" data-i="${i}">${esc(n.label)}</button>`).join('');
  const els = $$('button', labels);
  const g = App.ui.m3d = { renderer, nodes, dist: 13.5, auto: !REDUCED, raf: 0 };
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); g.w = w; g.h = h; };
  g.onResize = size; addEventListener('resize', size); size();

  const cv = renderer.domElement; let drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; g.auto = false; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; root.rotation.y += (e.clientX - drag.x) * 0.008; root.rotation.x = Math.max(-1.3, Math.min(1.3, root.rotation.x + (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', () => { drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); g.dist = Math.max(5, Math.min(20, g.dist + e.deltaY * 0.01)); g.auto = false; }, { passive: false });

  const v3 = new T3.Vector3(); let z = 19;
  (function frame() {
    g.raf = requestAnimationFrame(frame);
    if (g.auto) root.rotation.y += 0.0035;
    z += (g.dist - z) * 0.12; cam.position.set(0, 0, z);
    renderer.render(scene, cam);
    nodes.forEach((n, i) => { n.obj.getWorldPosition(v3); const depth = v3.z; v3.project(cam); const el = els[i]; el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * g.w}px,${(-v3.y * 0.5 + 0.5) * g.h}px)`; el.style.opacity = n.core ? 1 : Math.max(0.35, Math.min(1, 0.75 + depth * 0.12)); });
  })();
}
