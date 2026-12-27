import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router'
import { boardOf, type BoardMission } from '../../shared/desk.ts'
import { horizonYear, otherRole } from '../../shared/names.ts'
import { loadByYear, planWarnings, type PlanWarning } from '../../shared/plan.ts'
import type { MemberFamily, T } from '../../shared/types.ts'
import { duration, endYear, yearAndMonth } from '../../shared/years.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Confirm } from '../components/Confirm.tsx'
import { Locked } from '../components/Locked.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { useBoard } from '../components/Together.tsx'
import { ApiError } from '../lib/api.ts'
import { missionOf, useDesk } from '../lib/desk.tsx'
import { useDrag } from '../lib/drag.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'

/** Step 07: which year each mission begins, agreed by both, then published. */
export function Plan() {
  const { t } = useLang(), family = useFamily(), { state } = family.review
  return <>
    <StepStrip current="plan" />
    <section className="page wide">
      <PageHead number="07" title={t('Yearly roadmap', 'Peta jalan tahunan')} kicker={t('Year × mission', 'Tahun × misi')}>
        {t('Give each mission its years. When you both confirm, publish it as your roadmap.', 'Beri setiap misi tahunnya. Setelah Anda berdua setuju, terbitkan sebagai peta jalan Anda.')}
      </PageHead>
      {state === 'finished' || state === 'skipped' ? <Planner family={family} />
        : <Locked>{state === 'open' ? t('Finish the priority review first, or skip it.', 'Selesaikan tinjauan prioritas dahulu, atau lewati.') : t('This opens once you have reviewed your missions together.', 'Halaman ini terbuka setelah Anda meninjau misi bersama.')}</Locked>}
    </section>
  </>
}

const titleOf = (m: { title: string }, t: T) => m.title || t('Untitled mission', 'Misi tanpa judul')
/** 2027, 2028 and 2031 as "2027–2028, 2031". */
const spans = (years: number[]) => years.reduce<number[][]>((all, y) => { const last = all.at(-1); if (last && last[1] === y - 1) last[1] = y; else all.push([y, y]); return all }, []).map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ')

function warningText(w: PlanWarning, t: T): string {
  if (w.kind === 'early') return t(`“${titleOf(w.mission, t)}” starts before “${titleOf(w.after, t)}” is finished.`, `“${titleOf(w.mission, t)}” mulai sebelum “${titleOf(w.after, t)}” selesai.`)
  if ('years' in w && w.kind === 'busy') return t(`Up to ${w.count} missions at once in ${spans(w.years)}. Is that too much?`, `Sampai ${w.count} misi sekaligus pada ${spans(w.years)}. Apakah terlalu banyak?`)
  if ('years' in w) return t(`${w.count} missions should finish in ${spans(w.years)}.`, `${w.count} misi harus selesai pada ${spans(w.years)}.`)
  const names = w.missions.map(m => `“${titleOf(m, t)}”`).join(', ')
  return w.kind === 'late' ? t(`A milestone comes after the end of ${names}.`, `Ada milestone setelah akhir ${names}.`)
    : w.kind === 'hard' ? t(`${names} looks hard to do in so short a time.`, `${names} tampak sulit dalam waktu sesingkat itu.`)
      : t(`Not on the plan yet: ${names}.`, `Belum ada di rencana: ${names}.`)
}

function Planner({ family }: { family: MemberFamily }) {
  const { t, date } = useLang(), { change } = useMe(), save = useBoard(), toast = useToast(), navigate = useNavigate()
  const { selection, select, clear } = useDesk(), chosen = missionOf(selection)
  const all = boardOf(family), planned = all.filter(m => m.planned).sort((a, b) => a.startYear - b.startYear), tray = all.filter(m => !m.planned)
  const from = Math.min(family.startingYear, ...planned.map(m => m.startYear)), to = Math.max(horizonYear(family), from + 9, ...planned.map(endYear)), count = to - from + 1
  const years = Array.from({ length: count }, (_, i) => from + i), load = loadByYear(all, from, to), warnings = planWarnings(all)
  const [asking, setAsking] = useState(false)
  /** What was just clicked, until the server has it. */
  const [mark, setMark] = useState<boolean | null>(null)
  const { confirmed, changed } = family.review, { role, members } = family, other = otherRole(role), both = confirmed.wife && confirmed.husband
  const failed = () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
  const open = (m: BoardMission) => (m.id === chosen ? clear(true) : select({ kind: 'mission', id: m.id }))

  const box = useDrag<HTMLDivElement>((id, zone, _, at) => {
    const m = all.find(x => x.id === id)
    if (!m) return
    if (zone === 'tray') { if (m.planned) save(id, { planned: false }); return }
    const grid = box.current!.querySelector('.plan-rows')!.getBoundingClientRect(), width = grid.width / count
    // A bar goes where its beginning is let go, a card from the tray where its middle is.
    const year = from + (m.planned ? Math.round((at.left - grid.left) / width) : Math.floor((at.left + at.width / 2 - grid.left) / width))
    const startYear = Math.max(1950, Math.min(2150, year))
    if (!m.planned || startYear !== m.startYear) save(id, { planned: true, startYear })
  })

  async function confirm(yes: boolean) {
    setMark(yes)
    await change('/family/review/confirm', 'POST', { confirmed: yes }).catch(e => (e instanceof ApiError && e.code === 'empty' ? toast(t('Put at least one mission on the plan first', 'Masukkan minimal satu misi ke rencana dahulu')) : failed()))
    setMark(null)
  }
  const publish = () => change('/family/review/publish', 'POST').then(() => { toast(t('Your roadmap is published', 'Peta jalan Anda sudah terbit')); navigate('/journey') }, failed)

  return <div ref={box}>
    <section className="tray" data-drop="tray" aria-labelledby="tray">
      <div className="sec-row">
        <h2 className="sec" id="tray">{t('Not on the plan yet', 'Belum di rencana')} · {tray.length}</h2>
        {tray.length > 0 && <button className="key sm" onClick={() => change('/family/review/plan-all', 'POST').catch(failed)}>{t('Place all in their starting year', 'Letakkan semua di tahun mulainya')}</button>}
      </div>
      {tray.length ? <ul className="tray-cards">
        {tray.map(m => (
          <li key={m.id} data-by={m.shared ? 'both' : m.by}>
            <button className={`plan-card ${m.flag}`} data-drag={m.id} aria-pressed={m.id === chosen} onClick={() => open(m)}><b>{titleOf(m, t)}</b><small>{m.startYear} · {duration(m.years, t)}</small></button>
            <button className="ic" onClick={() => save(m.id, { planned: true })} aria-label={t(`Put “${titleOf(m, t)}” on the plan`, `Masukkan “${titleOf(m, t)}” ke rencana`)}>+</button>
          </li>
        ))}
      </ul> : <p className="quiet">{all.length ? t('Every mission has its years. Drag one here to take it off the plan.', 'Semua misi sudah punya tahunnya. Seret ke sini untuk mengeluarkannya dari rencana.') : t('There are no missions yet.', 'Belum ada misi.')}</p>}
    </section>

    <div className="plan" tabIndex={0} role="group" aria-label={t('Missions by year. Scroll sideways to see all years.', 'Misi menurut tahun. Gulir ke samping untuk melihat semua tahun.')}>
      <div className="plan-in" style={{ '--n': count } as CSSProperties}>
        <div className="plan-years" aria-hidden="true">{years.map(y => <span key={y} className={`${y === new Date().getFullYear() ? 'now' : ''} ${y === family.vision?.horizonYear ? 'gold' : ''}`}>{y}</span>)}</div>
        <div className="plan-rows" data-drop="plan">
          {planned.map(m => (
            <div key={m.id} className="plan-row" data-by={m.shared ? 'both' : m.by}>
              <button className={`plan-bar ${m.flag} ${m.status === 'done' ? 'done' : ''} ${(m.startYear - from) / count > 0.6 ? 'left' : ''}`} data-drag={m.id} aria-pressed={m.id === chosen} onClick={() => open(m)}
                style={{ left: `${((m.startYear - from) / count) * 100}%`, width: `${((m.years + 1) / count) * 100}%` }}
                aria-label={`${titleOf(m, t)}, ${yearAndMonth(m.startYear, m.startMonth, t)}–${endYear(m)}, ${duration(m.years, t)}`}>
                <span>{(m.shared ? ['wife', 'husband'] as const : [m.by]).map(r => <Avatar key={r} role={r} label="" />)}<b>{titleOf(m, t)}</b></span>
              </button>
            </div>
          ))}
          {!planned.length && <p className="quiet plan-empty">{t('Drag a mission here, or place all of them at once.', 'Seret misi ke sini, atau letakkan semuanya sekaligus.')}</p>}
        </div>
        <ul className="plan-load" aria-label={t('Missions under way in each year', 'Misi yang berjalan tiap tahun')}>
          {load.map((n, i) => <li key={years[i]} className={n >= 5 ? 'full' : ''}><i style={{ height: `${Math.min(n, 6) * 6}px` }} /><span className="sr">{years[i]}: </span>{n}</li>)}
        </ul>
      </div>
    </div>

    <div className="cols">
      <section className="panel">
        <h2 className="sec">{t('Worth another look', 'Perlu dilihat lagi')}</h2>
        {warnings.length ? <ul className="warnings">{warnings.map((w, i) => <li key={i}>{warningText(w, t)}</li>)}</ul> : <p className="ok-line"><i />{t('Nothing stands out. The plan looks balanced.', 'Tidak ada yang menonjol. Rencana tampak seimbang.')}</p>}
        <p className="quiet">{t('These are hints. None of them stops you.', 'Ini hanya petunjuk. Tidak ada yang menghalangi Anda.')}</p>
      </section>
      <section className="panel">
        <h2 className="sec">{t('Confirm it together', 'Setujui bersama')}</h2>
        <label className="check"><input type="checkbox" checked={mark ?? confirmed[role]} disabled={mark !== null || (!planned.length && !confirmed[role])} onChange={e => confirm(e.target.checked)} /> {members[role]!.name}: {t('I confirm this plan', 'saya menyetujui rencana ini')}</label>
        {!members[other] ? <p className="quiet">{t('Your partner has to join before you can publish.', 'Pasangan Anda harus bergabung sebelum bisa diterbitkan.')}</p>
          : confirmed[other] ? <p className="ok-line"><i />{members[other].name} {t('confirmed this plan.', 'menyetujui rencana ini.')}</p>
            : <p className="quiet">{members[other].name} {t('has not confirmed this plan yet.', 'belum menyetujui rencana ini.')}</p>}
        <p className="quiet">{t('Any change to the plan asks both of you again.', 'Setiap perubahan rencana meminta persetujuan Anda berdua lagi.')}</p>
      </section>
    </div>
    <footer className="page-foot">
      <button className="btn" disabled={!both || !changed} onClick={() => setAsking(true)}>{t('Publish our roadmap', 'Terbitkan peta jalan kami')}</button>
      <span className="why">{!changed && family.version ? t(`Version ${family.version.number} is published since ${date(family.version.publishedAt)}. Change something to make a new one.`, `Versi ${family.version.number} terbit sejak ${date(family.version.publishedAt)}. Ubah sesuatu untuk membuat versi baru.`)
        : both ? t('You both confirmed. It is ready.', 'Anda berdua sudah setuju. Siap diterbitkan.') : t('Both of you need to confirm first.', 'Anda berdua perlu menyetujui dahulu.')}</span>
    </footer>
    {asking && (
      <Confirm title={t('Publish this roadmap?', 'Terbitkan peta jalan ini?')} yes={t('Publish', 'Terbitkan')} onYes={publish} onClose={() => setAsking(false)}>
        <p>{family.listed ? t('The missions on the plan become your roadmap. Your family is listed, so visitors of the gallery can see it.', 'Misi dalam rencana menjadi peta jalan Anda. Keluarga Anda tampil di galeri, jadi pengunjung dapat melihatnya.')
          : t('The missions on the plan become your roadmap. Your family is hidden, so only the two of you see it.', 'Misi dalam rencana menjadi peta jalan Anda. Keluarga Anda disembunyikan, jadi hanya Anda berdua yang melihatnya.')}</p>
      </Confirm>
    )}
  </div>
}
