'use strict';
/* Step 04 Partner readiness and Step 05 Mission comparison (side by side). */

App.views.ready = {
  render() {
    const v = viewer(), both = state.submitted.wife && state.submitted.husband, just = App.ui.justSubmitted;
    const side = r => {
      const m = state.members[r], sub = state.submitted[r], ms = missionsBy(r), me = r === v;
      const summary = !m.joined ? T('Not in the family workspace yet', 'Belum berada di ruang keluarga') : sub ? count(ms.length, 'mission', 'misi') + T(' submitted', ' terkirim') : me ? (ms.length ? count(ms.length, 'private draft', 'draf pribadi') : T('No missions written yet', 'Belum ada misi')) : T('Writing privately', 'Menulis secara pribadi');
      let action = '';
      if (!m.joined) action = `<a class="link" href="#family">${T('Invite your partner', 'Undang pasangan Anda')}</a>`;
      else if (me) action = sub ? (state.compared ? '' : `<button class="link" data-act="reopen">${T('Reopen and revise', 'Buka kembali dan perbaiki')}</button>`) : (ms.length ? `<button class="btn sm" data-act="submitMissions">${T('Submit my missions', 'Kirim misi saya')}</button>` : `<a class="btn sm" href="#missions">${T('Write my missions', 'Tulis misi saya')}</a>`);
      else action = `<button class="link" data-act="switchViewer" data-role="${r}">${T('Switch to', 'Ganti ke')} ${esc(nameOf(r))}</button>`;
      return `<div class="rs rs-${r} ${sub ? 'is-ready' : ''} ${just === r ? 'just' : ''} ${m.joined ? '' : 'pending'}">
        <span class="rs-role cap">${roleLabel(r)}</span>
        ${avatar(r, 'xl')}
        <h2>${esc(nameOf(r))}</h2>
        <p class="rs-sum">${summary}</p>
        <p class="rs-flags">${sub ? CLS_KEYS.map(k => { const n = ms.filter(x => x.cls === k).length; return n ? `${flag(k)}<span class="cap">${n}</span>` : ''; }).join('') : ''}</p>
        <p class="rs-state ${sub ? 'is-on' : 'is-wait'}"><span>${sub ? T('READY', 'SIAP') : T('WAITING', 'MENUNGGU')}</span></p>
        <p class="rs-act">${action}</p></div>`;
    };
    return `<section class="page">
      ${head('04', T('Partner readiness', 'Kesiapan pasangan'), T('Wife × husband', 'Istri × suami'), T('Each of you submits on your own. The review opens once both of you are ready.', 'Masing-masing mengirim sendiri. Tinjauan dibuka setelah keduanya siap.'))}
      <div class="ready ${both ? 'both' : ''}">${side('wife')}<div class="rs-mid" aria-hidden="true"><span>&amp;</span></div>${side('husband')}</div>
      <p class="ready-banner ${both ? 'on' : ''}" aria-live="polite">${both ? T('‹ BOTH PARTNERS READY ›', '‹ KEDUANYA SIAP ›') : T('Waiting for both partners', 'Menunggu kedua pasangan')}</p>
      <footer class="page-foot center">
        ${both ? `<button class="btn" data-act="reviewTogether">${T('Review together', 'Tinjau bersama')}</button>` : `<button class="btn" disabled>${T('Review together', 'Tinjau bersama')}</button><span class="why">${T('Opens when both partners have submitted.', 'Terbuka setelah kedua pasangan mengirim.')}</span>`}
        <a class="link" href="#missions">${T('Back to my missions', 'Kembali ke misi saya')}</a>
      </footer>
    </section>`;
  },
  mount() { App.ui.justSubmitted = null; }
};
App.actions.reviewTogether = () => go('compare');

/* ---------- comparison ---------- */
function axes() {
  return [
    { k: T('Family alignment', 'Keselarasan keluarga'), d: T('How closely the missions support the shared vision and family values.', 'Seberapa dekat misi mendukung visi dan nilai keluarga.') },
    { k: T('Personal aspirations', 'Aspirasi pribadi'), d: T('Share of importance placed on personal goals such as health, career, travel and growth.', 'Porsi kepentingan pada tujuan pribadi seperti kesehatan, karier, perjalanan, dan pengembangan diri.') },
    { k: T('MUST priorities', 'Prioritas HARUS'), d: T('Average MUST value across missions: how much is non-negotiable.', 'Rata-rata nilai HARUS: seberapa banyak yang tidak bisa ditawar.') },
    { k: T('WANT priorities', 'Prioritas INGIN'), d: T('Average WANT value across missions: how much is hoped for.', 'Rata-rata nilai INGIN: seberapa banyak yang diharapkan.') },
    { k: T('CAN feasibility', 'Kelayakan MAMPU'), d: T('Average CAN value across missions: how achievable they look today.', 'Rata-rata nilai MAMPU: seberapa mungkin dicapai saat ini.') },
    { k: T('Long-term impact', 'Dampak jangka panjang'), d: T('How far ahead the missions reach, weighted by their importance.', 'Seberapa jauh jangkauan misi, ditimbang dengan kepentingannya.') }
  ];
}
function radarValues(who) {
  const ms = missionsBy(who); if (!ms.length) return [0, 0, 0, 0, 0, 0];
  const s0 = state.family.startYear, hz = Math.max((state.vision.horizon || s0 + 20) - s0, 1);
  const avg = f => ms.reduce((a, m) => a + f(m), 0) / ms.length, imp = ms.reduce((a, m) => a + m.importance, 0) || 1;
  const personal = ms.filter(m => (CATEGORIES.find(c => c.id === m.category) || {}).personal).reduce((a, m) => a + m.importance, 0) / imp;
  return [avg(m => alignment(m).total), personal * 100, avg(m => m.w.HARUS * 10), avg(m => m.w.INGIN * 10), avg(m => m.w.MAMPU * 10),
    avg(m => (Math.min(1, Math.max(0, (endY(m) - s0) / hz)) * 0.6 + (m.importance / 5) * 0.4) * 100)].map(Math.round);
}
function radarSVG(w, h, AX) {
  const cx = 280, cy = 200, R = 140, n = AX.length;
  const pt = (i, val) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, r = (R * val) / 100; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const poly = vals => vals.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
  const grid = [20, 40, 60, 80, 100].map(g => `<polygon class="rd-grid" points="${poly(AX.map(() => g))}"/>`).join('');
  const spokes = AX.map((_, i) => { const [x, y] = pt(i, 100); return `<line class="rd-grid" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('');
  const labels = AX.map((ax, i) => { const [x, y] = pt(i, 118), c = Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / n); return `<g class="ax" data-i="${i}" data-act="axisPick" tabindex="0" role="button" aria-label="${ax.k}"><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${Math.abs(c) < 0.01 ? 'middle' : c > 0 ? 'start' : 'end'}">${ax.k}</text></g>`; }).join('');
  const shape = (who, vals) => `<g class="rd rd-${who}"><polygon points="${poly(vals)}"/>${vals.map((v, i) => { const [x, y] = pt(i, v); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`; }).join('')}</g>`;
  return `<svg class="radar" viewBox="0 0 560 400" role="img" aria-label="${T('Radar chart comparing both partners across six dimensions', 'Diagram radar yang membandingkan kedua pasangan pada enam dimensi')}">${grid}${spokes}<text class="rd-scale" x="${cx + 4}" y="${cy - R - 4}">100</text>${shape('wife', w)}${shape('husband', h)}${labels}</svg>`;
}
function compareSets() {
  const W = missionsBy('wife'), H = missionsBy('husband'), all = [];
  W.forEach(a => H.forEach(b => { const sv = liveValues(a).filter(v => b.valueIds.includes(v)), cat = a.category === b.category; if (cat || sv.length) all.push({ a, b, cat, sv, strength: (cat ? 2 : 0) + sv.length }); }));
  all.sort((x, y) => y.strength - x.strength);
  /* one partner's mission faces at most one of the other's */
  const used = new Set(), pairs = [];
  all.forEach(p => { if (used.has(p.a.id) || used.has(p.b.id)) return; used.add(p.a.id); used.add(p.b.id); pairs.push(p); });
  const cnt = ms => { const c = {}; ms.forEach(m => liveValues(m).forEach(v => { c[v] = (c[v] || 0) + 1; })); return c; };
  const cw = cnt(W), ch = cnt(H);
  return {
    W, H, pairs, all, cw, ch, aloneW: W.filter(m => !used.has(m.id)), aloneH: H.filter(m => !used.has(m.id)),
    sharedVals: state.values.filter(v => cw[v.id] && ch[v.id]).sort((a, b) => (cw[b.id] + ch[b.id]) - (cw[a.id] + ch[a.id])),
    onlyW: state.values.filter(v => cw[v.id] && !ch[v.id]), onlyH: state.values.filter(v => ch[v.id] && !cw[v.id])
  };
}
function insights(c) {
  const out = [], wn = esc(nameOf('wife')), hn = esc(nameOf('husband')), q = m => `“${esc(m.title)}”`;
  const and = T(' and ', ' dan '), list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + and + a[a.length - 1]);
  if (c.sharedVals.length) {
    const p = c.all.find(x => x.sv.length);
    out.push({ kind: T('Strong alignment', 'Sangat selaras'), title: T('Both of you build on ', 'Anda berdua berpijak pada ') + list(c.sharedVals.slice(0, 3).map(v => esc(v.name))) + '.', text: p ? T(`${q(p.a)} from ${wn} and ${q(p.b)} from ${hn} draw on the same value. That is common ground to return to when priorities compete.`, `${q(p.a)} dari ${wn} dan ${q(p.b)} dari ${hn} bersumber pada nilai yang sama. Itulah pijakan bersama saat prioritas bersaing.`) : '' });
  }
  const topH = ms => ms.filter(m => m.cls === 'HARUS').sort((a, b) => b.importance - a.importance)[0];
  const cp = c.all.find(p => p.cat), hw = topH(c.W), hh = topH(c.H);
  if (cp) out.push({ kind: T('Shared ambition', 'Ambisi bersama'), title: T('You both wrote a mission about ', 'Anda berdua menulis misi tentang ') + catName(cp.a.category).toLowerCase() + '.', text: T(`${q(cp.a)} and ${q(cp.b)} point the same way. They may work better as one shared mission.`, `${q(cp.a)} dan ${q(cp.b)} searah. Mungkin lebih baik menjadi satu misi bersama.`) });
  else if (hw && hh) out.push({ kind: T('Shared ambition', 'Ambisi bersama'), title: T('Each of you named something that must happen.', 'Masing-masing menyebut hal yang harus terjadi.'), text: T(`${wn} flagged ${q(hw)} and ${hn} flagged ${q(hh)} as MUST. Together they describe the secure footing you both want for the family.`, `${wn} menandai ${q(hw)} dan ${hn} menandai ${q(hh)} sebagai HARUS. Keduanya menggambarkan pijakan aman yang Anda berdua inginkan.`) });
  const top = ms => { const t = {}; ms.forEach(m => { t[m.category] = (t[m.category] || 0) + m.importance; }); return Object.entries(t).sort((a, b) => b[1] - a[1])[0]; };
  const tw = top(c.W), th = top(c.H);
  if (tw && th && tw[0] !== th[0]) out.push({ kind: T('Different perspectives', 'Sudut pandang berbeda'), title: T(`${wn} gives most weight to ${catName(tw[0]).toLowerCase()}, ${hn} to ${catName(th[0]).toLowerCase()}.`, `${wn} paling menekankan ${catName(tw[0]).toLowerCase()}, ${hn} menekankan ${catName(th[0]).toLowerCase()}.`), text: T('A different emphasis is not a disagreement. Look at how one can make room for the other.', 'Penekanan yang berbeda bukan berarti berselisih. Lihat bagaimana yang satu memberi ruang bagi yang lain.') });
  let best = null;
  c.W.forEach(a => c.H.forEach(b => { if (a.importance < 4 || b.importance < 4) return; const ov = Math.min(endY(a), endY(b)) - Math.max(a.startYear, b.startYear) + 1; if (ov > 0 && (!best || ov > best.ov)) best = { a, b, ov }; }));
  if (best) out.push({ kind: T('Potential conflict', 'Potensi benturan'), tone: 'warn', title: T(`Two high-importance missions run side by side for ${yrs(best.ov).replace('≈ ', '')}.`, `Dua misi penting berjalan bersamaan selama ${yrs(best.ov).replace('± ', '')}.`), text: T(`${q(best.a)} and ${q(best.b)} both ask for time, money or attention in the same season. Decide which one leads, or stagger them.`, `${q(best.a)} dan ${q(best.b)} sama-sama meminta waktu, dana, atau perhatian di musim yang sama. Tentukan mana yang didahulukan, atau atur bergantian.`) });
  let opp = null;
  [...c.W.map(m => [m, c.ch, 'husband']), ...c.H.map(m => [m, c.cw, 'wife'])].forEach(([m, cnt, o]) => { if (m.shared || m.status === 'done') return; const vals = liveValues(m).filter(v => cnt[v]); const s = vals.length * m.importance; if (s && (!opp || s > opp.s)) opp = { m, o, s, vals }; });
  if (opp) out.push({ kind: T('Opportunity', 'Peluang'), tone: 'blue', title: q(opp.m) + T(' could become a shared family mission.', ' bisa menjadi misi bersama keluarga.'), text: T(`It rests on ${list(opp.vals.map(v => esc(valName(v))))}, which ${esc(nameOf(opp.o))} also builds on.`, `Misi ini berpijak pada ${list(opp.vals.map(v => esc(valName(v))))}, yang juga menjadi pijakan ${esc(nameOf(opp.o))}.`) });
  return out;
}
function mcard(m) {
  return `<button class="mcard" data-act="openMission" data-id="${m.id}"><b>${esc(m.title)}</b><span class="mcard-meta">${flag(m.cls)}<span class="dur">${yrs(m.years)}</span></span><span class="mcard-tags">${tags(liveValues(m).slice(0, 2))}</span></button>`;
}

App.views.compare = {
  render() {
    const AX = axes(), w = radarValues('wife'), h = radarValues('husband'), c = compareSets(), ins = insights(c);
    const who = r => { const ms = missionsBy(r); return `<div class="sbs-who sbs-${r}">${avatar(r, 'lg')}<div><h2>${esc(nameOf(r))}</h2><p class="cap">${roleLabel(r)} · ${count(ms.length, 'mission', 'misi')}</p><p class="rs-flags">${CLS_KEYS.map(k => { const n = ms.filter(x => x.cls === k).length; return n ? `${flag(k)}<span class="cap">${n}</span>` : ''; }).join('')}</p></div></div>`; };
    const n = Math.max(c.aloneW.length, c.aloneH.length), blank = `<span class="mcard none">—</span>`;
    const alone = Array.from({ length: n }, (_, i) => `<div class="sbs-row"><p class="sbs-link alone">${T('Stands on its own', 'Berdiri sendiri')}</p>${c.aloneW[i] ? mcard(c.aloneW[i]) : blank}${c.aloneH[i] ? mcard(c.aloneH[i]) : blank}</div>`).join('');
    return `<section class="page wide">
      ${head('05', T('Mission comparison', 'Perbandingan misi'), T('Two perspectives · one shared direction', 'Dua sudut pandang · satu arah bersama'), T('Side by side: where the two of you already agree, and where there is something to talk about.', 'Berdampingan: di mana Anda berdua sudah sepakat, dan di mana ada yang perlu dibicarakan.'))}
      <div class="sbs">
        <div class="sbs-heads">${who('wife')}${who('husband')}</div>
        <div class="bfly">${AX.map((ax, i) => `<button class="bf-row" data-act="axisPick" data-i="${i}">
            <span class="bf-n">${w[i]}</span><span class="bf-bar l"><i style="width:${w[i]}%"></i></span>
            <span class="bf-k">${ax.k}</span>
            <span class="bf-bar r"><i style="width:${h[i]}%"></i></span><span class="bf-n">${h[i]}</span></button>`).join('')}
          <p id="axisNote" class="quiet">${T('Select a dimension to see what it measures.', 'Pilih satu dimensi untuk melihat apa yang diukur.')}</p></div>
        <h2 class="sec">${T('Missions, side by side', 'Misi, berdampingan')}</h2>
        <div class="sbs-list">
          ${c.pairs.map(p => `<div class="sbs-row"><p class="sbs-link">${icon('route', 14)}${p.cat ? T('Same area', 'Bidang yang sama') + ' · ' + catName(p.a.category) : T('Shared value', 'Nilai yang sama') + ' · ' + esc(p.sv.map(valName).join(', '))}</p>${mcard(p.a)}${mcard(p.b)}</div>`).join('')}
          ${alone}
        </div>
      </div>
      <div class="cmp">
        <figure class="cmp-chart"><figcaption class="cap">${T('Overlap', 'Tumpang tindih')}</figcaption>${radarSVG(w, h, AX)}
          <div class="legend"><span class="lg lg-wife"><i></i>${esc(nameOf('wife'))}</span><span class="lg lg-husband"><i></i>${esc(nameOf('husband'))}</span></div></figure>
        <div class="cmp-side">
          <h2 class="sec">${T('What the comparison shows', 'Yang terlihat dari perbandingan')}</h2>
          <ol class="insights">${ins.map(x => `<li class="${x.tone || ''}"><p class="cap">${x.kind}</p><h3>${x.title}</h3>${x.text ? `<p>${x.text}</p>` : ''}</li>`).join('')}</ol>
        </div>
      </div>
      <h2 class="sec">${T('Family values in your missions', 'Nilai keluarga dalam misi Anda')}</h2>
      <div class="valcols"><div><p class="cap sub">${T('Both of you', 'Anda berdua')}</p><div class="tagrow">${c.sharedVals.map(v => `<span class="tag on">${esc(v.name)}</span>`).join('') || `<span class="quiet">${T('None yet', 'Belum ada')}</span>`}</div></div>
        <div><p class="cap sub">${T('Only', 'Hanya')} ${esc(nameOf('wife'))}</p><div class="tagrow">${c.onlyW.map(v => `<span class="tag">${esc(v.name)}</span>`).join('') || '<span class="quiet">—</span>'}</div></div>
        <div><p class="cap sub">${T('Only', 'Hanya')} ${esc(nameOf('husband'))}</p><div class="tagrow">${c.onlyH.map(v => `<span class="tag">${esc(v.name)}</span>`).join('') || '<span class="quiet">—</span>'}</div></div></div>
      <footer class="page-foot">
        <button class="btn" data-act="proceedReview">${state.compared ? T('Open the priority review', 'Buka tinjauan prioritas') : T('Proceed to family priority review', 'Lanjut ke tinjauan prioritas')}</button>
        <a class="link" href="#missions">${T('Return to my submissions', 'Kembali ke kiriman saya')}</a>
      </footer>
    </section>`;
  },
  mount(root) {
    const AX = axes();
    App.ui.axisPick = i => { $('#axisNote').innerHTML = `<b>${AX[i].k}.</b> ${AX[i].d}`; $$('.bf-row', root).forEach(el => el.classList.toggle('on', Number(el.dataset.i) === i)); $$('.ax', root).forEach(g => g.classList.toggle('on', Number(g.dataset.i) === i)); };
    $$('.ax, .bf-row', root).forEach(el => el.addEventListener('pointerenter', () => App.ui.axisPick(Number(el.dataset.i))));
  }
};
Object.assign(App.actions, {
  axisPick: d => App.ui.axisPick && App.ui.axisPick(Number(d.i)),
  proceedReview() { if (!state.compared) { state.compared = true; logAct(T('opened the priority review', 'membuka tinjauan prioritas')); } if (!state.review) state.review = 'open'; save(); go('review'); }
});
