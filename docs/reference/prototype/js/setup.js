'use strict';
/* Step 01 Family setup (with the values matrix), Step 02 Family vision, and Settings. */

const QR_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';

/* ---------- the Eisenhower matrix for family values ---------- */
function valuesMatrix(edit) {
  const chip = v => (edit
    ? `<button class="vchip ${App.ui.valSel === v.id ? 'sel' : ''}" data-drag="${v.id}" data-kind="value" data-grip data-act="valSel" data-id="${v.id}" aria-pressed="${App.ui.valSel === v.id}">${esc(v.name)}</button>`
    : `<span class="vchip">${esc(v.name)}</span>`);
  return `<div class="mx ${edit ? 'edit' : ''}">
    <div class="mx-y" aria-hidden="true"><span>${T('Low', 'Rendah')}</span><b>${T('Importance', 'Kepentingan')}</b><span>${T('High', 'Tinggi')}</span></div>
    <div class="mx-grid">${QUADS.map(q => {
      const k = quad(q), vs = state.values.filter(v => v.q === q);
      return `<section class="mx-q mx-${q}" ${edit ? `data-drop="quad" data-accept="value" data-q="${q}"` : ''} aria-label="${k.t}. ${k.s}">
        <header>${icon(k.ic, 22)}<h3>${k.t}</h3><p>${k.s}</p></header>
        <div class="mx-chips">${vs.map(chip).join('')}${!vs.length ? `<span class="mx-hint">${edit ? T('Drop a value here', 'Letakkan nilai di sini') : '—'}</span>` : ''}</div>
        <p class="mx-n">${k.n}</p></section>`;
    }).join('')}
      <p class="mx-bubble">${T('Don’t ask “What is urgent?”', 'Jangan bertanya “Apa yang mendesak?”')}<br>${T('Ask “What matters most to us?”', 'Tanyakan “Apa yang paling berarti bagi kita?”')}</p>
    </div>
    <div class="mx-x" aria-hidden="true"><span>${T('Urgent', 'Mendesak')}</span><b>${T('Urgency', 'Kemendesakan')}</b><span>${T('Not urgent', 'Tidak mendesak')}</span></div>
  </div>`;
}
function valueEditor() {
  const v = state.values.find(x => x.id === App.ui.valSel);
  if (!v) return `<p class="quiet vsel-empty">${T('Drag a value into the square where it belongs. Select one to say why it matters, move it, or remove it.', 'Seret nilai ke kotak yang sesuai. Pilih satu untuk menulis alasannya, memindahkan, atau menghapusnya.')}</p>`;
  return `<div class="vsel"><span class="vchip sel">${esc(v.name)}</span>
    <label class="field"><span>${T('Why this matters to us', 'Mengapa ini penting bagi kami')}</span><input id="vn-${v.id}" data-bind="values.${v.id}.note" value="${esc(v.note)}" placeholder="${T('One short sentence', 'Satu kalimat singkat')}" maxlength="120" autocomplete="off"></label>
    <div class="vsel-move"><span class="cap">${T('Move to', 'Pindahkan ke')}</span>${QUADS.map(q => `<button class="tag ${v.q === q ? 'on' : ''}" data-act="valQuad" data-id="${v.id}" data-q="${q}" aria-pressed="${v.q === q}">${quad(q).t}</button>`).join('')}
      <button class="link danger" data-act="valRemove" data-id="${v.id}">${T('Remove', 'Hapus')}</button></div></div>`;
}

/* ---------- Step 01: who is in the family, the family name, the share link ---------- */
const ARTIFACT_URL = 'https://claude.ai/artifact/4kGJjfbKV45ALoErCLesyT';
const inviteLink = code => `${ARTIFACT_URL}#join-${code}`;
/* the family name writes itself from the members' names until someone edits it */
function autoFamilyName() {
  const c = state.creator, names = [state.members[c].name, state.members[other(c)].name].map(n => n.trim()).filter(Boolean);
  return names.length ? T(`The ${names.join(' & ')} Family`, `Keluarga ${names.join(' & ')}`) : '';
}
function memberRows() {
  const v = viewer(), c = state.creator, partner = other(c);
  return [c, partner].map(r => {
    const m = state.members[r];
    const st = m.joined ? (r === v ? T('You', 'Anda') : T('Joined ', 'Bergabung ') + (m.joinedAt ? fmtDate(m.joinedAt) : '')) : (state.invite && state.invite.status === 'pending' ? T('Invited', 'Diundang') : T('Not invited yet', 'Belum diundang'));
    return `<div class="member ${m.joined ? '' : 'pending'}">${avatar(r, 'md')}
      <label class="field"><span>${roleLabel(r)}</span><input id="m-${r}" data-bind="members.${r}.name" value="${esc(m.name)}" placeholder="${r === c ? T('Your name', 'Nama Anda') : T('Your partner’s name', 'Nama pasangan Anda')}" autocomplete="off" maxlength="30"></label>
      <span class="cap st">${st}</span></div>`;
  }).join('') + (!state.members[partner].joined ? `<p class="quiet">${T('You are setting this family up as the', 'Anda menyiapkan keluarga ini sebagai')} ${roleLabel(c).toLowerCase()}. <button class="link" data-act="swapCreator">${T('I am the', 'Saya')} ${roleLabel(partner).toLowerCase()}</button></p>` : '');
}
function nameHint() { return state.family.nameAuto ? T('Filled in from your names. Edit it whenever you like.', 'Terisi otomatis dari nama Anda. Bisa diubah kapan saja.') : T('Clear the field to fill it in from your names again.', 'Kosongkan untuk mengisi otomatis dari nama Anda lagi.'); }
function inviteBlock() {
  const s = state, partner = other(s.creator);
  if (s.members[partner].joined) return `<p class="ok-line"><i></i>${T('Both partners are in the family workspace.', 'Kedua pasangan sudah berada di ruang keluarga.')}</p>`;
  const inv = s.invite, live = inv && inv.status === 'pending' && Date.now() <= inv.expires;
  if (!live) {
    const note = !inv ? '' : inv.status === 'declined' ? T('The last invitation was declined. You can share a new link.', 'Undangan terakhir ditolak. Anda bisa membagikan tautan baru.') : inv.status === 'revoked' ? T('The last link was revoked.', 'Tautan terakhir dibatalkan.') : T('The last link expired.', 'Tautan terakhir sudah kedaluwarsa.');
    return `<div class="invite">${note ? `<p class="warn-line">${note}</p>` : ''}<button class="btn ghost" data-act="inviteCreate">${icon('link', 16)}${T('Create a share link', 'Buat tautan undangan')}</button></div>`;
  }
  return `<div class="invite"><div class="invite-live">
      <p class="cap">${icon('link', 14)} ${T('Share link · expires', 'Tautan undangan · berakhir')} ${fmtDate(inv.expires)}</p>
      <div class="inline share"><input id="shareLink" readonly value="${inviteLink(inv.code)}" aria-label="${T('Share link', 'Tautan undangan')}"><button class="btn sm" data-act="inviteCopy">${T('Copy link', 'Salin tautan')}</button></div>
      ${App.ui.qrOpen ? `<div class="qr" id="qrBox" data-code="${inviteLink(inv.code)}" role="img" aria-label="QR"></div>` : ''}
      <p class="quiet">${T('Send this link to your partner. If they already have a profile, their missions come with them into this family. You are notified first, so you can view and compare.', 'Kirim tautan ini ke pasangan Anda. Jika ia sudah punya profil, misinya ikut masuk ke keluarga ini. Anda diberi tahu lebih dulu, sehingga bisa melihat dan membandingkan.')}</p>
      <p class="btnrow"><button class="btn ghost sm" data-act="inviteOpen">${T('Open the link as your partner', 'Buka tautan sebagai pasangan')}</button><button class="link" data-act="qrToggle">${App.ui.qrOpen ? T('Hide QR code', 'Sembunyikan kode QR') : T('Show QR code', 'Tampilkan kode QR')}</button><button class="link" data-act="inviteRevoke">${T('Revoke', 'Batalkan')}</button></p>
      <p class="quiet">${T('Prototype: the link opens only in this browser, so the button above stands in for your partner.', 'Prototipe: tautan hanya terbuka di peramban ini, jadi tombol di atas mewakili pasangan Anda.')}</p>
    </div></div>`;
}
function familyFoot() {
  return done('family')
    ? `<a class="btn" href="#vision">${T('Continue', 'Lanjut')}</a><a class="link" href="#missions">${T('Skip the vision and write missions', 'Lewati visi dan tulis misi')}</a>`
    : `<button class="btn" disabled>${T('Continue', 'Lanjut')}</button><span class="why">${T('Add a name and at least one value to continue.', 'Isi nama dan minimal satu nilai untuk melanjutkan.')}</span>`;
}
App.views.family = {
  render() {
    const s = state, taken = new Set(s.values.map(x => x.name.toLowerCase()));
    const presets = PRESET_VALUES.filter(p => !taken.has(p[0].toLowerCase()) && !taken.has(p[1].toLowerCase())).map(p => T(p[0], p[1]));
    const loose = s.values.filter(v => !v.q);
    return `<section class="page">
      ${head('01', T('Family setup', 'Keluarga'), T('People × values', 'Anggota × nilai'), T('Every journey starts with a shared vision. Begin with who you are, then what you value.', 'Setiap perjalanan dimulai dari visi bersama. Mulailah dari siapa Anda, lalu apa yang Anda junjung.'))}
      <div class="cols">
        <div class="col panel">
          <h2 class="sec">${T('Who is in this family?', 'Siapa anggota keluarga ini?')}</h2>
          ${memberRows()}
          <h2 class="sec">${T('Invite your partner', 'Undang pasangan Anda')}</h2>
          ${inviteBlock()}
        </div>
        <div class="col panel">
          <h2 class="sec">${T('Your family', 'Keluarga Anda')}</h2>
          <label class="field"><span>${T('Family name', 'Nama keluarga')}</span><input id="f-name" class="big" data-bind="family.name" value="${esc(s.family.name)}" placeholder="${esc(autoFamilyName() || T('Type your names first', 'Isi nama Anda dahulu'))}" autocomplete="off" maxlength="60"></label>
          <p class="quiet hint" id="nameHint">${nameHint()}</p>
          <label class="field"><span>${T('Description', 'Deskripsi')} <em>${T('optional', 'opsional')}</em></span><textarea id="f-desc" data-bind="family.description" rows="2" placeholder="${T('A sentence about who you are today', 'Satu kalimat tentang keluarga Anda saat ini')}" maxlength="240">${esc(s.family.description)}</textarea></label>
          <label class="field short"><span>${T('Starting year', 'Tahun mulai')}</span><input id="f-year" type="number" min="1950" max="2100" data-bind="family.startYear" value="${s.family.startYear}"></label>
          <label class="check"><input id="f-listed" type="checkbox" data-bind="gallery.listed" ${s.gallery.listed ? 'checked' : ''}> ${T('Show our roadmap in the family gallery', 'Tampilkan peta jalan kami di galeri keluarga')}</label>
          <p class="quiet">${T('The gallery shows the family name, first names, vision, values and published mission titles. Drafts, notes and discussions are never shown.', 'Galeri menampilkan nama keluarga, nama depan, visi, nilai, dan judul misi yang sudah terbit. Draf, catatan, dan diskusi tidak pernah ditampilkan.')} <a class="link" href="#gallery">${T('Open the gallery', 'Buka galeri')}</a></p>
        </div>
      </div>
      <div class="block">
        <header class="block-head"><h2>${T('Family values', 'Nilai keluarga')}</h2><p class="kicker">${T('Importance × urgency', 'Kepentingan × kemendesakan')}</p></header>
        <div class="vtray" data-drop="vtray" data-accept="value">
          <p class="cap">${T('Not placed yet', 'Belum ditempatkan')} · ${loose.length}</p>
          <div class="mx-chips">${loose.map(v => `<button class="vchip ${App.ui.valSel === v.id ? 'sel' : ''}" data-drag="${v.id}" data-kind="value" data-grip data-act="valSel" data-id="${v.id}">${esc(v.name)}</button>`).join('')}
            ${presets.map(n => `<button class="tag add" data-act="valAdd" data-name="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>
          <form class="inline" data-submit="valCustom"><input id="customValue" placeholder="${T('Add your own value', 'Tambah nilai Anda sendiri')}" aria-label="${T('Add your own value', 'Tambah nilai Anda sendiri')}" autocomplete="off" maxlength="40"><button class="btn ghost sm">${T('Add value', 'Tambah nilai')}</button></form>
        </div>
        ${valuesMatrix(true)}
        <div id="valEditor">${valueEditor()}</div>
      </div>
      <footer class="page-foot" id="foot">${familyFoot()}</footer>
    </section>`;
  },
  mount() { const q = $('#qrBox'); if (q) drawQR(q); },
  live(path) {
    const f = state.family, input = $('#f-name');
    if (path === 'family.name') { f.nameAuto = !f.name.trim(); if (f.nameAuto) f.name = autoFamilyName(); $('#nameHint').textContent = nameHint(); save(); }
    if (path.startsWith('members.') && f.nameAuto) { f.name = autoFamilyName(); input.value = f.name; input.placeholder = f.name || T('Type your names first', 'Isi nama Anda dahulu'); save(); }
    $('#foot').innerHTML = familyFoot(); $('#brandName').textContent = brandWord(); renderStepsOnly();
  }
};

async function drawQR(box) {
  try {
    await loadScript(QR_LIB);
    const qr = window.qrcode(0, 'M'); qr.addData(box.dataset.code); qr.make();
    const n = qr.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    box.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="148" height="148" shape-rendering="crispEdges"><path d="${d}" fill="currentColor"/></svg>`;
  } catch (e) { box.innerHTML = `<p class="quiet">${T('The QR code could not be drawn. Share the link instead.', 'Kode QR tidak dapat dibuat. Bagikan tautannya saja.')}</p>`; }
}

Object.assign(App.actions, {
  swapCreator() {
    const s = state, was = s.creator, now = other(was);
    s.creator = now; s.members[now].joined = true; s.members[now].joinedAt = Date.now(); s.members[was].joined = false; s.members[was].joinedAt = null;
    [s.members[now].name, s.members[was].name] = [s.members[was].name, s.members[now].name];
    setViewer(now); save(); App.render();
  },
  inviteCreate() { state.invite = makeInvite(); save(); App.render(); toast(T('Share link created', 'Tautan undangan dibuat')); },
  inviteCopy() {
    const input = $('#shareLink'), ok = () => toast(T('Link copied', 'Tautan disalin')), manual = () => { input.focus(); input.select(); toast(T('Select and copy the link', 'Pilih lalu salin tautannya')); };
    try { navigator.clipboard.writeText(input.value).then(ok, manual); } catch (e) { manual(); }
  },
  qrToggle() { App.ui.qrOpen = !App.ui.qrOpen; App.render(); },
  inviteRevoke() { state.invite.status = 'revoked'; save(); App.render(); toast(T('Link revoked', 'Tautan dibatalkan')); },
  inviteOpen() { location.hash = 'join-' + state.invite.code; },
  valAdd(d) {
    const name = (d.name || '').trim(); if (!name) return;
    if (state.values.some(v => v.name.toLowerCase() === name.toLowerCase())) { toast(name + T(' is already one of your values', ' sudah ada dalam nilai Anda')); return; }
    const v = { id: 'v-' + uid(), name, note: '', q: null }; state.values.push(v); App.ui.valSel = v.id; save(); App.render();
  },
  valCustom() { App.actions.valAdd({ name: $('#customValue').value }); App.ui.focus = '#customValue'; App.render(); },
  valSel(d) { App.ui.valSel = App.ui.valSel === d.id ? null : d.id; App.render(); },
  valQuad(d) { const v = state.values.find(x => x.id === d.id); if (!v) return; v.q = d.q; save(); App.render(); },
  valRemove(d) {
    state.values = state.values.filter(v => v.id !== d.id);
    state.vision.valueIds = state.vision.valueIds.filter(x => x !== d.id);
    state.missions.forEach(m => { m.valueIds = m.valueIds.filter(x => x !== d.id); });
    App.ui.valSel = null; save(); App.render();
  }
});
function moveValue(id, q, before) {
  const a = state.values, v = a.find(x => x.id === id); if (!v) return;
  a.splice(a.indexOf(v), 1); v.q = q;
  const b = before && a.find(x => x.id === before); if (b) a.splice(a.indexOf(b), 0, v); else a.push(v);
  App.ui.valSel = id; save(); App.render();
}
App.drops.quad = ({ id, zone, before }) => moveValue(id, zone.dataset.q, before);
App.drops.vtray = ({ id, before }) => moveValue(id, null, before);

/* ---------- Step 02: family vision ---------- */
function visionFoot() {
  const has = !!state.vision.statement.trim();
  return `<button class="btn" data-act="visionNext">${has ? T('Continue to your missions', 'Lanjut ke misi Anda') : T('Skip for now', 'Lewati dulu')}</button><span class="why">${has ? '' : T('The vision is optional. You can write it later, once your missions show you where you are heading.', 'Visi bersifat opsional. Anda bisa menulisnya nanti, setelah misi menunjukkan arah Anda.')}</span><a class="link" href="#family">${T('Back to family setup', 'Kembali ke keluarga')}</a>`;
}
function agreeLine() {
  const v = viewer(), o = other(v), vi = state.vision;
  return `<label class="check"><input id="vi-agree" type="checkbox" data-bind="vision.agree.${v}" ${vi.agree[v] ? 'checked' : ''}> ${esc(nameOf(v))}: ${T('I agree with this wording', 'saya setuju dengan rumusan ini')}</label>
    <p class="${vi.agree[o] ? 'ok-line' : 'quiet'}">${vi.agree[o] ? '<i></i>' : ''}${state.members[o].joined ? esc(nameOf(o)) + (vi.agree[o] ? T(' agrees with this wording.', ' setuju dengan rumusan ini.') : T(' has not agreed to this wording yet.', ' belum menyetujui rumusan ini.')) : T('Your partner can agree once they have joined.', 'Pasangan Anda bisa menyetujui setelah bergabung.')}</p>`;
}
App.views.vision = {
  render() {
    const vi = state.vision;
    return `<section class="page">
      ${head('02', T('Family vision', 'Visi keluarga'), T('Optional · values → vision → missions', 'Opsional · nilai → visi → misi'), T('Where do we want this journey to take us? The vision is optional. When you write one, every mission points back to it.', 'Ke mana kita ingin perjalanan ini membawa kita? Visi bersifat opsional. Jika ditulis, setiap misi mengacu padanya.'))}
      <div class="cols wide-left">
        <div class="col panel">
          <label class="field"><span>${T('Vision title', 'Judul visi')}</span><input id="vi-title" class="big" data-bind="vision.title" value="${esc(vi.title)}" placeholder="${T('A short name for it', 'Nama singkat')}" autocomplete="off" maxlength="80"></label>
          <label class="field"><span>${T('Vision statement', 'Pernyataan visi')}</span><textarea id="vi-statement" class="statement" data-bind="vision.statement" rows="5" placeholder="${T('Build a loving family that grows together, lives with purpose, contributes to others, and creates a meaningful legacy.', 'Membangun keluarga yang penuh kasih, bertumbuh bersama, hidup dengan tujuan, dan meninggalkan warisan yang bermakna.')}" maxlength="600">${esc(vi.statement)}</textarea></label>
          <label class="field short"><span>${T('Horizon year', 'Tahun cakrawala')}</span><input id="vi-horizon" type="number" min="${state.family.startYear}" max="2150" data-bind="vision.horizon" value="${vi.horizon ?? ''}"></label>
          <h2 class="sec">${T('Values this vision rests on', 'Nilai yang menopang visi ini')}</h2>
          <div class="tagrow">${orderedValues().map(x => `<button class="tag ${vi.valueIds.includes(x.id) ? 'on' : ''}" data-act="visionVal" data-id="${x.id}" aria-pressed="${vi.valueIds.includes(x.id)}">${esc(x.name)}</button>`).join('')}</div>
          <h2 class="sec">${T('Visual inspiration', 'Inspirasi visual')} <em>${T('optional', 'opsional')}</em></h2>
          ${vi.image ? `<figure class="inspo"><img src="${vi.image}" alt="${T('Visual inspiration for the family vision', 'Inspirasi visual untuk visi keluarga')}"><button class="link" data-act="visionImageClear">${T('Remove image', 'Hapus gambar')}</button></figure>`
            : `<label class="file"><input id="vi-image" type="file" accept="image/*" data-change="visionImage"><span>${T('Choose an image', 'Pilih gambar')}</span> <em>${T('A picture that feels like where you are heading.', 'Gambar yang menggambarkan arah tujuan Anda.')}</em></label>`}
        </div>
        <div class="col panel">
          <h2 class="sec">${T('Refine it together', 'Sempurnakan bersama')}</h2>
          <div id="agreeBox">${agreeLine()}</div>
          <h2 class="sec">${T('Discussion', 'Diskusi')}</h2>
          ${thread(vi.notes, 'vision')}
        </div>
      </div>
      <footer class="page-foot" id="foot">${visionFoot()}</footer>
    </section>`;
  },
  live(path) {
    if (path === 'vision.statement') { const o = other(viewer()); if (state.vision.agree[o]) { state.vision.agree[o] = false; save(); $('#agreeBox').innerHTML = agreeLine(); } }
    $('#foot').innerHTML = visionFoot(); renderStepsOnly();
  }
};
Object.assign(App.actions, {
  visionNext() { if (!state.vision.statement.trim()) state.vision.skipped = true; save(); go('missions'); },
  visionVal(d) { const a = state.vision.valueIds, i = a.indexOf(d.id); i < 0 ? a.push(d.id) : a.splice(i, 1); save(); App.render(); },
  visionImage(d, input) {
    const f = input.files && input.files[0]; if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      state.vision.image = c.toDataURL('image/jpeg', 0.8); save(); App.render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast(T('That file could not be read as an image', 'Berkas itu tidak bisa dibaca sebagai gambar')); };
    img.src = url;
  },
  visionImageClear() { state.vision.image = null; save(); App.render(); }
});

/* ---------- Settings ---------- */
App.views.workspace = {
  render() {
    const W = state.weights;
    return `<section class="page">
      ${head('', T('Settings', 'Pengaturan'), T('How this family workspace behaves', 'Cara kerja ruang keluarga ini'), '')}
      <div class="cols">
        <div class="col panel">
          <h2 class="sec">${T('Language', 'Bahasa')}</h2>
          <div class="seg"><button data-act="setLang" data-l="en" aria-pressed="${LANG === 'en'}">English</button><button data-act="setLang" data-l="id" aria-pressed="${LANG === 'id'}">Bahasa Indonesia</button></div>
          <h2 class="sec">${T('Classification weights', 'Bobot klasifikasi')}</h2>
          <p class="quiet">${T('Each mission carries a MUST, WANT and CAN value. These weights decide how much each one counts toward a mission’s importance score.', 'Setiap misi punya nilai HARUS, INGIN, dan MAMPU. Bobot ini menentukan seberapa besar pengaruhnya pada skor kepentingan misi.')}</p>
          ${CLS_KEYS.map(k => `<div class="wrow">${flag(k)}<span class="wq">${cls(k).q}</span>
            <label class="range"><span class="sr">${cls(k).label}</span><input id="wt-${k}" type="range" min="0" max="5" step="1" data-bind="weights.${k}" data-out="wto-${k}" value="${W[k]}"><output id="wto-${k}">${W[k]}</output></label></div>`).join('')}
          <h2 class="sec">${T('Members and roles', 'Anggota dan peran')}</h2>
          ${['wife', 'husband'].map(r => `<div class="member ${state.members[r].joined ? '' : 'pending'}">${avatar(r, 'md')}<label class="field"><span>${roleLabel(r)}</span><input id="ws-${r}" data-bind="members.${r}.name" value="${esc(state.members[r].name)}" autocomplete="off" maxlength="30"></label><span class="cap st">${state.members[r].joined ? T('Joined', 'Bergabung') : T('Not joined', 'Belum bergabung')}</span></div>`).join('')}
          <p class="quiet">${T('Switch between partners with the two profiles at the top. Open this page in a second tab, switch that tab to the other partner, and the two tabs stay in sync.', 'Ganti pasangan lewat dua profil di atas. Buka halaman ini di tab kedua, ganti tab itu ke pasangan lain, dan keduanya tetap sinkron.')}</p>
        </div>
        <div class="col panel">
          <h2 class="sec">${T('Roadmap versions', 'Versi peta jalan')}</h2>
          ${state.versions.length ? `<ul class="plain">${state.versions.slice().reverse().map(v => `<li><span class="cap">${T('Version', 'Versi')} ${v.n}</span> ${T('published', 'terbit')} ${fmtDate(v.at)} · ${esc(nameOf(v.by))}</li>`).join('')}</ul>` : `<p class="quiet">${T('Nothing published yet. Both partners confirm the roadmap in step 07.', 'Belum ada yang terbit. Kedua pasangan menyetujui peta jalan di langkah 07.')}</p>`}
          <h2 class="sec">${T('Family gallery', 'Galeri keluarga')}</h2>
          <label class="check"><input id="ws-listed" type="checkbox" data-bind="gallery.listed" ${state.gallery.listed ? 'checked' : ''}> ${T('Show our roadmap in the family gallery', 'Tampilkan peta jalan kami di galeri keluarga')}</label>
          <p class="quiet">${T('Untick to hide your family from the gallery. Nothing else changes.', 'Hapus centang untuk menyembunyikan keluarga Anda dari galeri. Yang lain tidak berubah.')} <a class="link" href="#gallery">${T('Open the gallery', 'Buka galeri')}</a></p>
          <h2 class="sec">Data</h2>
          <p class="quiet">${T('Everything is saved in this browser only.', 'Semua hanya tersimpan di peramban ini.')}</p>
          <p class="btnrow"><button class="btn ghost sm" data-act="askFresh">${T('Start a blank family', 'Mulai keluarga kosong')}</button><button class="btn ghost sm" data-act="loadSample">${T('Fill my workspace with the sample family', 'Isi ruang saya dengan keluarga contoh')}</button></p>
          <p><button class="link" data-act="signOut">${T('Leave and return to the gallery as a visitor', 'Keluar dan kembali ke galeri sebagai pengunjung')}</button></p>
          <h2 class="sec">${T('What this prototype simulates', 'Yang disimulasikan prototipe ini')}</h2>
          <ul class="plain small">
            <li><b>${T('Sign-in and share links.', 'Masuk dan tautan undangan.')}</b> ${T('The link opens only in this browser. You join on your partner’s behalf, with an example of a profile they already have.', 'Tautan hanya terbuka di peramban ini. Anda bergabung atas nama pasangan, dengan contoh profil yang sudah ia miliki.')}</li>
            <li><b>${T('The gallery.', 'Galeri.')}</b> ${T('Other families in it are examples you can open and read. Yours is listed for you alone until there is a shared backend.', 'Keluarga lain di dalamnya adalah contoh yang bisa dibuka dan dibaca. Keluarga Anda hanya terlihat oleh Anda sampai ada backend bersama.')}</li>
            <li><b>${T('Two partners.', 'Dua pasangan.')}</b> ${T('Both live in this browser. Drafts are hidden from the other partner’s view until submitted.', 'Keduanya ada di peramban ini. Draf tersembunyi dari pasangan sampai dikirim.')}</li>
            <li><b>${T('Real-time sync.', 'Sinkron waktu nyata.')}</b> ${T('Works between tabs of this browser, not yet between devices.', 'Berjalan antar-tab di peramban ini, belum antar-perangkat.')}</li>
          </ul>
        </div>
      </div>
    </section>`;
  }
};
