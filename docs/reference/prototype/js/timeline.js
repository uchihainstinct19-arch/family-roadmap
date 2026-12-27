'use strict';
/* Home: the family map (01 journey timeline, 02 vision and missions, 03 values) and the Heaven / legacy endpoint. */

const TL_PAD = 56, TL_MAX = 320, TL_LY = 96;
let TLD = null; /* data for the timeline currently on screen */
const tlState = () => App.ui.tl || (App.ui.tl = { ppy: null, sel: null, scroll: 0 });
const tlX = (y, ppy) => TL_PAD + (y - TLD.s0) * ppy;

function tlData() {
  const s0 = state.family.startYear || NOW_YEAR, items = {};
  const add = (y, it) => { y = Math.max(y == null ? s0 : y, s0); (items[y] = items[y] || []).push(it); };
  add(s0, { type: 'start', major: true });
  const live = state.published ? state.missions.filter(m => m.planned) : [];
  live.forEach(m => { add(endY(m), { type: 'mission', major: true, m }); m.milestones.forEach(ms => add(msY(m, ms), { type: 'step', m, ms })); });
  if (state.vision.statement.trim() && state.vision.horizon) add(state.vision.horizon, { type: 'vision', major: true });
  const years = Object.keys(items).map(Number).sort((a, b) => a - b);
  years.forEach(y => items[y].sort((a, b) => (b.major ? 1 : 0) - (a.major ? 1 : 0)));
  const end = Math.max(s0 + 6, years[years.length - 1] + 2), load = [];
  for (let y = s0; y < end; y++) load.push({ y, n: live.filter(m => m.startYear <= y && endY(m) >= y).length });
  return { s0, end, items, years, live, load };
}
function itemTitle(it) { return it.type === 'mission' ? it.m.title : it.type === 'step' ? (it.ms.title || T('Milestone', 'Milestone')) : it.type === 'vision' ? (state.vision.title || T('Our family vision', 'Visi keluarga kami')) : T('Foundation', 'Fondasi'); }
function itemDesc(it) { return it.type === 'mission' ? (it.m.outcome || it.m.desc) : it.type === 'step' ? it.m.title : it.type === 'vision' ? T('The horizon we set for our family vision.', 'Cakrawala yang kami tetapkan untuk visi keluarga.') : (state.family.description || T('Where the journey begins.', 'Tempat perjalanan dimulai.')); }
function nodeHTML(y, its, i) {
  const f = its[0], major = !!f.major, missions = its.filter(x => x.type === 'mission'), stepsOnly = its.filter(x => x.type === 'step');
  let st = '';
  if (missions.length) st = missions.every(x => x.m.status === 'done') ? 'done' : missions.some(x => x.m.status === 'active' || progress(x.m) > 0) ? 'active' : '';
  else if (stepsOnly.length && stepsOnly.length === its.length) st = stepsOnly.every(x => x.ms.done) ? 'done' : '';
  const more = its.length - 1, meta = [more > 0 ? `+${more} ${T('more', 'lagi')}` : '', st ? status(st) : ''].filter(Boolean).join(' · ');
  return `<button class="tl-node ${major ? 'major' : 'minor'} ${its.some(x => x.type === 'vision') ? 'gold' : ''} ${st === 'done' ? 'is-done' : ''}" style="--i:${i}" data-act="tlSelect" data-year="${y}" data-y="${y}" aria-expanded="false" aria-label="${y}: ${esc(itemTitle(f))}">
    <span class="tl-year">${y}${y === NOW_YEAR ? `<em>${T('now', 'kini')}</em>` : ''}</span><span class="tl-drop"></span><span class="tl-dot"></span><span class="tl-stem"></span>
    <span class="tl-label"><b>${esc(itemTitle(f))}</b><span class="tl-desc">${esc(itemDesc(f))}</span>${meta ? `<i>${meta}</i>` : ''}</span></button>`;
}
/* Labels hang left-aligned from their dot, as captions. Working right to left: a label is narrowed to end before
   the next one, and only when that leaves too little room does it drop a row, so no stem ever crosses a caption.
   A label that still cannot fit at this zoom is hidden; its dot stays selectable. */
const TL_LOD = [{ min: 78, max: 128, rows: 3, rh: 62, lh: 56 }, { min: 104, max: 156, rows: 2, rh: 92, lh: 78 }, { min: 128, max: 190, rows: 2, rh: 112, lh: 92 }];
function tlRows(ppy) {
  const lod = ppy >= 140 ? 2 : ppy >= 64 ? 1 : 0, c = TL_LOD[lod], rows = {}, widths = {}, placed = [];
  for (let i = TLD.years.length - 1; i >= 0; i--) {
    const y = TLD.years[i], x = (y - TLD.s0) * ppy;
    if (!TLD.items[y].some(it => it.major) && lod < 2) { rows[y] = -1; continue; }
    const near = placed.filter(p => p.x - x < c.min + 12), r = near.length ? 1 + Math.max(...near.map(p => p.r)) : 0;
    if (r > c.rows) { rows[y] = -1; continue; }
    const block = placed.filter(p => p.r >= r).sort((a, b) => a.x - b.x)[0];
    rows[y] = r; widths[y] = Math.round(block ? Math.min(c.max, block.x - x - 12) : c.max); placed.push({ x, r });
  }
  const deepest = Math.max(0, ...Object.values(rows));
  return { lod, rows, widths, height: TL_LY + 44 + 16 + deepest * c.rh + 8 + c.lh + 12 };
}
function tlLayout(ppy, info) {
  const track = $('#tlTrack'); if (!track) return;
  const W = tlX(TLD.end, ppy); track.style.width = W + 'px';
  $$('[data-y]', track).forEach(el => { el.style.left = tlX(Number(el.dataset.y), ppy) + 'px'; });
  $$('.tl-gap', track).forEach(el => { const a = Number(el.dataset.a), b = Number(el.dataset.b); el.style.left = tlX((a + b) / 2, ppy) + 'px'; el.classList.toggle('off', (b - a) * ppy < 104); });
  /* the soft curve above the line: how many missions are under way in each year */
  const cv = $('#tlCurve');
  if (cv) {
    const H = 40, max = Math.max(1, ...TLD.load.map(p => p.n)); let px = tlX(TLD.s0, ppy), py = H, d = `M${px} ${H}`;
    TLD.load.forEach(p => { const x = tlX(p.y + 0.5, ppy), y = H - (p.n / max) * 32, mx = (px + x) / 2; d += ` C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y; });
    const xe = tlX(TLD.end, ppy), mx = (px + xe) / 2; d += ` C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${H} ${xe} ${H}`;
    cv.setAttribute('width', W); cv.children[0].setAttribute('d', d + 'Z'); cv.children[1].setAttribute('d', d);
  }
  if (info) {
    track.dataset.lod = info.lod; track.classList.toggle('sparse', ppy < 9);
    $$('.tl-node', track).forEach(el => { const y = el.dataset.year; el.dataset.row = info.rows[y]; el.style.setProperty('--lw', (info.widths[y] || TL_LOD[info.lod].max) + 'px'); });
    $('#tl').style.height = Math.max(info.height, 290) + 'px';
  }
  $$('#tlMini [data-my]').forEach(el => { el.style.left = (tlX(Number(el.dataset.my), ppy) / W) * 100 + '%'; });
  tlSync();
}
function tlSync() {
  const sc = $('#tlScroll'), win = $('#mmWin'); if (!sc) return;
  const W = sc.scrollWidth; win.style.left = (sc.scrollLeft / W) * 100 + '%'; win.style.width = Math.min(100, (sc.clientWidth / W) * 100) + '%';
  const t = tlState(), caret = $('#tldCaret');
  if (caret && t.sel != null && t.ppy) { const x = tlX(t.sel, t.ppy) - sc.scrollLeft, off = sc.getBoundingClientRect().left - caret.parentElement.getBoundingClientRect().left; caret.style.transform = `translateX(${Math.max(10, Math.min(sc.clientWidth - 10, x)) + off}px) rotate(45deg)`; caret.classList.toggle('off', x < 0 || x > sc.clientWidth); }
}
const tlFit = () => { const sc = $('#tlScroll'); return Math.max(6, (sc.clientWidth - TL_PAD - 40) / (TLD.end - TLD.s0)); };
function tlZoomTo(target, anchor, animate) {
  const t = tlState(), sc = $('#tlScroll'); if (!sc) return;
  target = Math.max(Math.min(tlFit(), t.ppy), Math.min(TL_MAX, target));
  if (anchor == null) anchor = sc.clientWidth / 2;
  const from = t.ppy, year = TLD.s0 + (sc.scrollLeft + anchor - TL_PAD) / from, info = tlRows(target);
  const apply = p => { tlLayout(p, p === target ? info : null); sc.scrollLeft = tlX(year, p) - anchor; };
  cancelAnimationFrame(t.raf); t.ppy = target;
  if (!animate || REDUCED || Math.abs(target - from) < 0.5) { apply(target); return; }
  if (target < from) $('#tlTrack').dataset.lod = info.lod;
  const t0 = performance.now(), dur = 340;
  (function step(now) { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); apply(k === 1 ? target : from + (target - from) * e); if (k < 1) t.raf = requestAnimationFrame(step); })(t0);
}
function tlZoomAnim(from, to) {
  const t = tlState(), info = tlRows(to); t.ppy = to;
  if (REDUCED || Math.abs(to - from) < 0.5) { tlLayout(to, info); return; }
  $('#tlTrack').dataset.lod = info.lod;
  const t0 = performance.now();
  (function step(now) { const k = Math.min(1, (now - t0) / 340), e = 1 - Math.pow(1 - k, 3); tlLayout(k === 1 ? to : from + (to - from) * e, k === 1 ? info : null); if (k < 1) t.raf = requestAnimationFrame(step); })(t0);
}

function tlDetail(y) {
  const its = TLD.items[y] || [], missions = its.filter(x => x.type === 'mission'), listed = new Set(missions.map(x => x.m.id));
  const stepsHere = its.filter(x => x.type === 'step' && !listed.has(x.m.id));
  const also = TLD.live.filter(m => !listed.has(m.id) && m.startYear <= y && endY(m) >= y && !stepsHere.some(s => s.m.id === m.id));
  const into = y - TLD.s0;
  const ro = App.ui.readonly;
  const box = (m, s) => `<label class="check"><input id="tl-${s.id}" type="checkbox" data-change="tlStep" data-mid="${m.id}" data-ms="${s.id}" ${s.done ? 'checked' : ''} ${ro ? 'disabled' : ''}><span class="cap">${msY(m, s)}</span><span>${esc(s.title || T('Milestone', 'Milestone'))}</span></label>`;
  const block = m => {
    const p = progress(m), n = m.milestones.length, k = m.milestones.filter(s => s.done).length;
    return `<article class="tld-m">
      <header><h3>${esc(m.title)}</h3><p class="card-meta">${whoChip(m)}${flag(m.cls)}<span class="dur">${yrs(m.years)}</span><span class="cap">${status(m.status)}</span></p></header>
      ${m.desc ? `<p>${esc(m.desc)}</p>` : ''}
      <div class="prog"><span class="bar"><i style="width:${Math.round(p * 100)}%"></i></span><span class="cap">${n ? `${k} / ${count(n, 'step', 'milestone')}` : status(m.status)}</span></div>
      ${n ? `<p class="cap sub">${T('Key activities', 'Kegiatan utama')}</p><ul class="acts">${m.milestones.map(s => `<li class="${msY(m, s) === y ? 'this' : ''}">${box(m, s)}</li>`).join('')}</ul>` : ''}
      ${liveValues(m).length ? `<p class="cap sub">${T('Family values', 'Nilai keluarga')}</p><p class="tagrow">${tags(liveValues(m))}</p>` : ''}
      ${m.outcome ? `<p class="cap sub">${T('Expected outcome', 'Hasil yang diharapkan')}</p><p class="outcome">${esc(m.outcome)}</p>` : ''}
      <p><button class="link" data-act="openMission" data-id="${m.id}">${T('Open mission', 'Buka misi')}</button></p>
    </article>`;
  };
  let body = missions.map(x => block(x.m)).join('');
  if (stepsHere.length) body += `<article class="tld-m"><header><h3>${missions.length ? T('Also this year', 'Juga tahun ini') : T('Steps this year', 'Milestone tahun ini')}</h3></header><ul class="acts">${stepsHere.map(x => `<li class="this">${box(x.m, x.ms)}<button class="link sub-link" data-act="openMission" data-id="${x.m.id}">${whoChip(x.m)} ${esc(x.m.title)}</button></li>`).join('')}</ul></article>`;
  if (its.some(x => x.type === 'start')) body += `<article class="tld-m"><header><h3>${T('Foundation', 'Fondasi')}</h3></header><p>${esc(state.family.description || T('Where the journey begins.', 'Tempat perjalanan dimulai.'))}</p>${state.values.length ? `<p class="cap sub">${T('The values we start from', 'Nilai awal kami')}</p><p class="tagrow">${orderedValues().map(v => `<span class="tag">${esc(v.name)}</span>`).join('')}</p>` : ro ? '' : `<p><a class="link" href="#family">${T('Choose your family values', 'Pilih nilai keluarga Anda')}</a></p>`}</article>`;
  if (its.some(x => x.type === 'vision')) body += `<article class="tld-m gold"><header><h3>${esc(state.vision.title || T('Our family vision', 'Visi keluarga kami'))}</h3><p class="cap">${T('Vision horizon', 'Cakrawala visi')}</p></header><p class="outcome">${esc(state.vision.statement)}</p><p class="tagrow">${tags(state.vision.valueIds)}</p>${ro ? '' : `<p><a class="link" href="#vision">${T('Open the vision', 'Buka visi')}</a></p>`}</article>`;
  return `<div class="tld-in"><i class="tld-caret" id="tldCaret"></i>
    <div class="tld-year"><span class="cap">${into === 0 ? T('Where we begin', 'Titik awal kami') : T(`${into} ${into === 1 ? 'year' : 'years'} into the journey`, `Tahun ke-${into} perjalanan`)}</span><strong>${y}</strong>
      ${also.length ? `<p class="cap sub">${T('Also under way', 'Juga berjalan')}</p><ul class="also">${also.map(m => `<li><button class="link" data-act="openMission" data-id="${m.id}">${esc(m.title)}</button></li>`).join('')}</ul>` : ''}
      <button class="btn ghost sm" data-act="tlSelect" data-year="${y}">${T('Back to the whole journey', 'Kembali ke seluruh perjalanan')}</button></div>
    <div class="tld-body">${body}</div></div>`;
}

/* 02 — the vision at the centre, missions branching out by priority */
function connectMap() {
  const vis = visibleMissions(), vi = state.vision;
  const branch = (id, side) => {
    const c = col(id), ms = vis.filter(m => m.column === id);
    const list = `<ul class="br-list">${ms.slice(0, 4).map(m => { const next = m.milestones.find(s => !s.done); return `<li><button data-act="openMission" data-id="${m.id}"><span class="br-y">${yrsShort(m.years)}</span><span class="br-t"><b>${esc(m.title || T('Untitled mission', 'Misi tanpa judul'))}</b>${next && next.title ? `<i>→ ${esc(next.title)}</i>` : ''}</span></button></li>`; }).join('') || `<li class="none">${T('Nothing here yet', 'Belum ada')}</li>`}${ms.length > 4 ? `<li class="none">+${ms.length - 4} ${T('more', 'lagi')}</li>` : ''}</ul>`;
    return `<div class="branch ${side}"><div class="node">${icon(c.ic, 20)}<span>${c.title}</span><em>${ms.length}</em></div>${list}</div>`;
  };
  return `<div class="cmap">
    <div class="cm-col l">${branch('must', 'l')}${branch('could', 'l')}</div>
    <div class="cm-mid"><a class="cm-core" ${App.ui.readonly ? '' : 'href="#vision"'}><span>${T('One family vision', 'Satu visi keluarga')}</span><b>${esc(vi.title || (vi.statement.trim() ? T('Our vision', 'Visi kami') : T('Write your vision', 'Tulis visi Anda')))}</b>${vi.horizon ? `<i>${vi.horizon}</i>` : ''}</a></div>
    <div class="cm-col r">${branch('want', 'r')}${branch('later', 'r')}</div>
    <div class="cm-filter">${icon('filter', 20)}<div><b>${T('Filter', 'Saringan')}</b><i>${T('“Does this mission connect to our vision?”', '“Apakah misi ini terhubung dengan visi kita?”')}</i><span>${T('No connection = no priority', 'Tidak terhubung = bukan prioritas')}</span></div></div>
  </div>`;
}

App.views.timeline = {
  render() {
    TLD = tlData();
    const d = TLD, t = tlState(), ro = App.ui.readonly, n = ro ? null : nextStep(), last = state.versions[state.versions.length - 1], vis = visibleMissions();
    if (t.sel != null && !d.items[t.sel]) t.sel = null;
    const ticks = []; for (let y = d.s0; y <= d.end; y++) ticks.push(`<span class="tl-tick ${y % 5 === 0 ? 't5' : ''} ${y % 10 === 0 ? 't10' : ''}" data-y="${y}">${d.items[y] ? '' : `<em>${y}${y === NOW_YEAR ? ' · ' + T('now', 'kini') : ''}</em>`}</span>`);
    const gaps = d.years.slice(1).map((y, i) => `<span class="tl-gap" data-a="${d.years[i]}" data-b="${y}">${yrsShort(y - d.years[i])}</span>`);
    const stepsAll = vis.flatMap(m => m.milestones), stepsDone = stepsAll.filter(s => s.done).length;
    const ahead = Math.max(0, (state.vision.horizon || d.end) - Math.max(NOW_YEAR, d.s0));
    const tile = (num, label, ic, to) => { const href = ro ? '' : to; return `<${href ? `a href="#${href}"` : 'div'} class="tile"><span class="tile-ic">${icon(ic, 20)}</span><strong>${num}</strong><span>${label}</span>${href ? '<i aria-hidden="true">›</i>' : ''}</${href ? 'a' : 'div'}>`; };
    const names = ['wife', 'husband'].filter(r => state.members[r].joined).map(r => esc(nameOf(r))).join(' & ');
    const sect = (num, title, kicker, extra = '') => `<header class="sect-head"><div><h2><span class="num">${num}</span><span class="dash">—</span>${title}</h2><p class="kicker">${kicker}</p></div>${extra}</header>`;
    return `<section class="tl-page">
      <header class="hero">
        <p class="over"><span></span>${T('Family roadmap', 'Peta jalan keluarga')}${ro ? ' · ' + T('example', 'contoh') : ''}<span></span></p>
        <h1 class="poster">${esc(state.family.name || T('Your family map', 'Peta keluarga Anda'))}</h1>
        <p class="tagline">${state.vision.statement.trim() ? esc(state.vision.statement) : T('Your journey through time starts here. Set up your family, and the years will fill in.', 'Perjalanan Anda dimulai di sini. Siapkan keluarga Anda, dan tahun-tahunnya akan terisi.')}</p>
        <div class="hero-row">
          <div class="duo">${avatar('wife', 'lg')}${avatar('husband', 'lg')}<div><b>${names}</b><span class="cap">${last ? `${T('Version', 'Versi')} ${last.n} · ${fmtDate(last.at)}` : T('Not published yet', 'Belum diterbitkan')}${state.dirty ? ' · ' + T('unconfirmed changes', 'ada perubahan') : ''}</span></div></div>
          <div class="tiles">${tile(vis.length, T('Missions', 'Misi'), 'flag', 'missions')}${tile(state.values.length, T('Family values', 'Nilai keluarga'), 'grid', 'family')}${tile(`${stepsDone}<small>/${stepsAll.length}</small>`, T('Steps done', 'Milestone selesai'), 'check')}${tile(ahead, T('Years to our horizon', 'Tahun menuju cakrawala'), 'clock', 'vision')}</div>
        </div>
        ${n ? `<a class="next" href="#${n.id}"><span class="cap">${T('Next · step', 'Berikutnya · langkah')} ${n.n}</span><b>${n.name}</b><span class="arrow" aria-hidden="true">${icon('arrow', 18)}</span></a>` : ''}
      </header>

      <section class="sect">
        ${sect('01', T('Journey', 'Perjalanan'), T('Years × milestones', 'Tahun × milestone'), `<div class="tl-bar">
          <div class="tl-ctl"><button class="ic" data-act="tlZoom" data-f="0.66" aria-label="${T('Zoom out', 'Perkecil')}">−</button><button class="ic" data-act="tlZoom" data-f="1.5" aria-label="${T('Zoom in', 'Perbesar')}">+</button><button class="link" data-act="tlFitAll">${T('Whole journey', 'Seluruh perjalanan')}</button></div>
          <div class="tl-ctl"><span class="cap">${T('Jump to', 'Lompat ke')}</span><button class="link" data-act="tlJump" data-to="start">${T('Start', 'Awal')}</button><button class="link" data-act="tlJump" data-to="now">${T('This year', 'Tahun ini')}</button><button class="link" data-act="tlJump" data-to="end">${T('Heaven', 'Surga')}</button></div></div>`)}
        <div class="tl ${App.ui.intro ? 'intro' : ''} ${t.sel != null ? 'has-sel' : ''}" id="tl">
          <div class="tl-scroll" id="tlScroll" tabindex="0" role="group" aria-label="${T('Family timeline. Drag or scroll sideways to move through the years.', 'Linimasa keluarga. Seret atau gulir ke samping untuk menjelajah tahun.')}">
            <div class="tl-track" id="tlTrack">
              <svg class="tl-curve" id="tlCurve" height="40" aria-hidden="true"><path class="c-fill"/><path class="c-line"/></svg>
              <div class="tl-line"></div>${ticks.join('')}${gaps.join('')}
              ${d.years.map((y, i) => nodeHTML(y, d.items[y], i)).join('')}
              ${state.published ? '' : `<p class="tl-empty" data-y="${d.s0 + 1}">${T('Missions appear here once both of you confirm the roadmap.', 'Misi muncul di sini setelah Anda berdua menyetujui peta jalan.')}</p>`}
            </div>
          </div>
          <a class="tl-end" id="tlEnd" ${ro ? 'tabindex="-1"' : 'href="#legacy"'} aria-label="${T('Heaven and beyond, our eternal destination. Open the family legacy page.', 'Surga dan sesudahnya, tujuan kekal kami. Buka halaman warisan keluarga.')}">
            <span class="te-line"></span><span class="te-inf">∞</span><span class="te-drop"></span><span class="te-mark"><i></i></span><span class="te-stem"></span>
            <span class="te-label"><b>${T('Heaven', 'Surga')} <span>/ ${T('Beyond', 'Kekal')}</span></b><span>${T('Our eternal destination', 'Tujuan kekal kami')}</span></span>
          </a>
        </div>
        <div class="tl-mini" id="tlMini" aria-hidden="true"><i class="mm-line"></i>${d.years.map(y => `<i class="mm-dot ${d.items[y].some(x => x.major) ? 'major' : ''} ${d.items[y].some(x => x.type === 'vision') ? 'gold' : ''}" data-my="${y}"></i>`).join('')}<span class="mm-win" id="mmWin"></span><i class="mm-end"></i></div>
        <div class="tl-detail ${t.sel != null ? 'open' : ''}" id="tlDetail" aria-live="polite"><div class="tld-clip" id="tldClip">${t.sel != null ? tlDetail(t.sel) : ''}</div></div>
        <p class="tl-key"><span><i class="k-major"></i>${T('Mission complete', 'Misi tuntas')}</span><span><i class="k-minor"></i>${T('Step along the way', 'Milestone di perjalanan')}</span><span><i class="k-curve"></i>${T('How full each year is', 'Seberapa padat tiap tahun')}</span><span><i class="k-gold"></i>${T('Vision and Heaven', 'Visi dan Surga')}</span></p>
      </section>

      <div class="flow" aria-hidden="true"></div>
      <section class="sect">
        ${sect('02', T('Connect', 'Hubungkan'), T('Vision → missions → next step', 'Visi → misi → langkah berikutnya'), ro ? '' : `<a class="link" href="#missions">${T('Open missions', 'Buka misi')}</a>`)}
        ${connectMap()}
      </section>

      <div class="flow" aria-hidden="true"></div>
      <section class="sect">
        ${sect('03', T('Values', 'Nilai'), T('Importance × urgency', 'Kepentingan × kemendesakan'), ro ? '' : `<a class="link" href="#family">${T('Arrange values', 'Atur nilai')}</a>`)}
        ${valuesMatrix(false)}
      </section>

      <footer class="outro"><p>${T('A plan tells you what to do.', 'Rencana memberi tahu apa yang dikerjakan.')}</p><p>${T('A family map tells you why.', 'Peta keluarga memberi tahu alasannya.')}</p></footer>
    </section>`;
  },
  mount(root) {
    App.ui.tlOff && App.ui.tlOff(); /* re-rendering the same view must not stack listeners */
    const t = tlState(), sc = $('#tlScroll', root);
    if (t.ppy == null) t.ppy = Math.max(tlFit(), 46);
    tlLayout(t.ppy, tlRows(t.ppy));
    sc.scrollLeft = t.scroll || 0;
    $$('.tl-node', root).forEach(el => { const on = Number(el.dataset.year) === t.sel; el.classList.toggle('sel', on); el.setAttribute('aria-expanded', String(on)); });
    tlSync();
    sc.addEventListener('scroll', () => { t.scroll = sc.scrollLeft; tlSync(); }, { passive: true });
    /* wheel: sideways travel, or zoom with ctrl / pinch */
    sc.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); tlZoomTo(t.ppy * (e.deltaY < 0 ? 1.12 : 0.89), e.clientX - sc.getBoundingClientRect().left, false); return; }
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = sc.scrollWidth - sc.clientWidth;
      if ((e.deltaY < 0 && sc.scrollLeft <= 0) || (e.deltaY > 0 && sc.scrollLeft >= max - 1)) return;
      e.preventDefault(); sc.scrollLeft += e.deltaY;
    }, { passive: false });
    /* mouse drag to travel; touch uses native scrolling */
    let drag = null;
    sc.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = { x: e.clientX, s: sc.scrollLeft, moved: false }; });
    const move = e => { if (!drag) return; const dx = e.clientX - drag.x; if (!drag.moved && Math.abs(dx) < 5) return; drag.moved = true; sc.classList.add('grabbing'); sc.scrollLeft = drag.s - dx; };
    const up = () => { if (drag && drag.moved) { App.dragged = true; setTimeout(() => { App.dragged = false; }, 80); } drag = null; sc.classList.remove('grabbing'); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    sc.addEventListener('keydown', e => { if (e.target !== sc) return; if (e.key === 'ArrowRight') sc.scrollBy({ left: 120 }); if (e.key === 'ArrowLeft') sc.scrollBy({ left: -120 }); });
    /* minimap */
    const mini = $('#tlMini', root); let md = false;
    const seek = e => { const r = mini.getBoundingClientRect(); sc.scrollLeft = ((e.clientX - r.left) / r.width) * sc.scrollWidth - sc.clientWidth / 2; };
    mini.addEventListener('pointerdown', e => { md = true; mini.setPointerCapture(e.pointerId); seek(e); });
    mini.addEventListener('pointermove', e => { if (md) seek(e); });
    mini.addEventListener('pointerup', () => { md = false; }); mini.addEventListener('pointercancel', () => { md = false; });
    /* dots arrive as they scroll into view */
    let io = null;
    if (!REDUCED && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { if (en.target.dataset.seen) en.target.classList.add('arrive'); io.unobserve(en.target); } else en.target.dataset.seen = '1'; }), { root: sc, threshold: 0.9 });
      $$('.tl-dot', root).forEach(el => io.observe(el));
    }
    const onResize = () => { if (!$('#tlTrack')) return; tlZoomTo(Math.max(t.ppy, tlFit()), null, false); };
    addEventListener('resize', onResize);
    App.ui.tlOff = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('resize', onResize); io && io.disconnect(); cancelAnimationFrame(t.raf); };
    if (App.ui.intro) setTimeout(() => { App.ui.intro = false; const el = $('#tl'); el && el.classList.remove('intro'); }, 2600);
  },
  leave() { App.ui.tlOff && App.ui.tlOff(); App.ui.tlOff = null; },
  escape() { const t = tlState(); if (t.sel != null) App.actions.tlSelect({ year: t.sel }); }
};

Object.assign(App.actions, {
  tlSelect(d) {
    const t = tlState(), y = Number(d.year), sc = $('#tlScroll'), det = $('#tlDetail');
    t.sel = t.sel === y ? null : y;
    $$('.tl-node').forEach(el => { const on = Number(el.dataset.year) === t.sel; el.classList.toggle('sel', on); el.setAttribute('aria-expanded', String(on)); });
    $('#tl').classList.toggle('has-sel', t.sel != null);
    if (t.sel == null) { det.classList.remove('open'); return; }
    $('#tldClip').innerHTML = tlDetail(y); det.classList.add('open');
    const x = tlX(y, t.ppy), pad = Math.min(160, sc.clientWidth * 0.3);
    if (x < sc.scrollLeft + 40 || x > sc.scrollLeft + sc.clientWidth - pad) sc.scrollTo({ left: x - sc.clientWidth * 0.35, behavior: REDUCED ? 'auto' : 'smooth' });
    tlSync();
    setTimeout(() => { if (det.getBoundingClientRect().top > innerHeight - 220) $('#tl').scrollIntoView({ block: 'start', behavior: REDUCED ? 'auto' : 'smooth' }); }, 150);
  },
  tlZoom(d) { tlZoomTo(tlState().ppy * Number(d.f), null, true); },
  tlFitAll() { const t = tlState(), from = t.ppy; cancelAnimationFrame(t.raf); tlZoomAnim(from, tlFit()); $('#tlScroll').scrollTo({ left: 0 }); },
  tlJump(d) {
    const t = tlState(), sc = $('#tlScroll'), beh = REDUCED ? 'auto' : 'smooth';
    if (d.to === 'start') sc.scrollTo({ left: 0, behavior: beh });
    else if (d.to === 'now') { const y = Math.max(TLD.s0, Math.min(TLD.end, NOW_YEAR)); sc.scrollTo({ left: tlX(y, t.ppy) - sc.clientWidth * 0.3, behavior: beh }); if (NOW_YEAR < TLD.s0) toast(T('The journey starts in ', 'Perjalanan dimulai pada ') + TLD.s0); }
    else { sc.scrollTo({ left: sc.scrollWidth, behavior: beh }); const e = $('#tlEnd'); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); e.focus({ preventScroll: true }); }
  },
  tlStep(d, el) {
    const m = M(d.mid), s = m && m.milestones.find(x => x.id === d.ms); if (!s) return;
    s.done = el.checked;
    if (m.milestones.every(x => x.done)) m.status = 'done'; else if (m.status === 'done' || (m.status === 'planned' && s.done)) m.status = 'active';
    logAct(T(`${s.done ? 'completed' : 'reopened'} “${s.title}”`, `${s.done ? 'menuntaskan' : 'membuka kembali'} “${s.title}”`)); save(); App.render();
  }
});

/* ---------- Heaven / legacy ---------- */
function legacyQs() {
  return [['q1', T('What values do we want to pass down?', 'Nilai apa yang ingin kita wariskan?')], ['q2', T('What do we hope our children remember?', 'Apa yang kita harap diingat anak-anak?')], ['q3', T('What impact do we want to leave?', 'Dampak apa yang ingin kita tinggalkan?')],
    ['q4', T('What principles should continue through future generations?', 'Prinsip apa yang harus diteruskan lintas generasi?')], ['q5', T('What does a meaningful life mean to our family?', 'Apa arti hidup yang bermakna bagi keluarga kita?')]];
}
App.views.legacy = {
  render() {
    const L = state.legacy, v = viewer();
    return `<section class="page legacy">
      <a class="link back" href="#timeline">← ${T('Return to the timeline', 'Kembali ke linimasa')}</a>
      <div class="lg-mark" aria-hidden="true"><i></i></div>
      <header class="page-head"><h1><span class="num">∞</span><span class="dash">—</span>${T('Heaven', 'Surga')}</h1><p class="kicker gold">${T('The final destination', 'Tujuan akhir')}</p>
        <p class="lede">${T('Beyond everything we build, the legacy we leave behind.', 'Melampaui semua yang kita bangun, inilah warisan yang kita tinggalkan.')}</p>
        <p class="quiet lg-note">${T('This is not a date on a calendar. It is the direction the whole timeline points in.', 'Ini bukan tanggal di kalender, melainkan arah yang dituju seluruh linimasa.')}</p></header>
      <div class="lg-qs">${legacyQs().map(([k, q], i) => `<label class="lg-q"><span class="cap">${String(i + 1).padStart(2, '0')}</span><b>${q}</b>
        <textarea id="lg-${k}" data-bind="legacy.answers.${k}" rows="3" placeholder="${T('Write it together, in your own words', 'Tulis bersama, dengan kata-kata Anda sendiri')}" maxlength="800">${esc(L.answers[k] || '')}</textarea></label>`).join('')}</div>
      ${state.values.length ? `<p class="lg-vals"><span class="cap">${T('The values you named', 'Nilai yang Anda sebutkan')}</span>${orderedValues().map(x => `<span class="tag">${esc(x.name)}</span>`).join('')}</p>` : ''}
      <div class="lg-statement"><h2 class="sec">${T('Our family legacy statement', 'Pernyataan warisan keluarga kami')}</h2>
        <textarea id="lg-statement" class="statement" data-bind="legacy.statement" rows="4" placeholder="${T('We want to be remembered as a family who…', 'Kami ingin dikenang sebagai keluarga yang…')}" maxlength="800">${esc(L.statement)}</textarea>
        <div class="lg-sign">${['wife', 'husband'].map(r => (r === v
          ? `<label class="check"><input id="lg-sign-${r}" type="checkbox" data-bind="legacy.signed.${r}" ${L.signed[r] ? 'checked' : ''}> ${esc(nameOf(r))}: ${T('this speaks for me', 'ini mewakili saya')}</label>`
          : `<p class="${L.signed[r] ? 'ok-line' : 'quiet'}">${L.signed[r] ? '<i></i>' : ''}${esc(nameOf(r))} ${L.signed[r] ? T('has signed this statement.', 'sudah menandatangani pernyataan ini.') : T('has not signed yet.', 'belum menandatangani.')}</p>`)).join('')}</div>
      </div>
      <p class="cap saved">${T('Saved as you write', 'Tersimpan saat Anda menulis')}</p>
    </section>`;
  }
};
