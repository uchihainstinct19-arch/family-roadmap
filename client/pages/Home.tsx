import { useMemo } from 'react'
import { Link } from 'react-router'
import { deskFamily, waitingFor } from '../../shared/desk.ts'
import { familyName, horizonYear } from '../../shared/names.ts'
import { stepStates } from '../../shared/steps.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { categoryName } from '../../shared/vocabulary.ts'
import { duration, progress, yearAndMonth } from '../../shared/years.ts'
import { Activities } from '../components/Activities.tsx'
import { ComingUp } from '../components/desk/News.tsx'
import { Icon, type IconName } from '../components/Icon.tsx'
import { FlagMark, OwnerMark } from '../components/marks.tsx'
import { RoadmapState } from '../components/RoadmapState.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { missionOf, useDesk } from '../lib/desk.tsx'
import { view } from '../lib/kept.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily } from '../lib/me.tsx'
import { nextStep } from '../lib/next.ts'

/** Where the two of them stand today, and what comes next. */
export function Home() {
  const { t, lang } = useLang(), { write, busy } = useDesk()
  const family = useFamily(), { family: drawn, draft } = useMemo(() => deskFamily(family), [family])
  const now = new Date(), hour = now.getHours()
  const hello = hour < 11 ? t('Good morning', 'Selamat pagi') : hour < 15 ? t('Good afternoon', 'Selamat siang') : hour < 18 ? t('Good afternoon', 'Selamat sore') : t('Good evening', 'Selamat malam')
  const waiting = waitingFor(family), open = waiting.map(w => nextStep(w, family, t))
  // With a roadmap published, a vision still unwritten is only a suggestion.
  const optional = !!family.version && waiting[0] === 'vision', first = optional ? undefined : open[0], more = optional ? open : open.slice(1)
  const next = first ?? { to: '/journey', title: t('Your roadmap is published', 'Peta jalan Anda sudah terbit'), text: t('Tick off milestones as you reach them. Change the plan whenever life changes.', 'Centang milestone yang tercapai. Ubah rencana kapan pun hidup berubah.'), action: t('Open our journey', 'Buka perjalanan kami') }
  const steps = drawn.missions.flatMap(m => m.milestones), done = steps.filter(s => s.done).length
  const guided = stepStates(family), finished = guided.filter(s => s.state === 'done').length
  const years = Math.max(0, horizonYear(family) - Math.max(now.getFullYear(), family.startingYear))
  const share = (part: number, whole: number) => <span className="bar"><i style={{ width: `${whole ? Math.round((part / whole) * 100) : 0}%` }} /></span>
  const shortcuts: [string, IconName, string][] = [
    ['/journey', 'route', t('Our journey', 'Perjalanan kami')], ['/values', 'grid', t('Arrange values', 'Atur nilai')],
    ['/vision', 'eye', t('Our vision', 'Visi kami')], ['/gallery', 'album', t('Other families', 'Keluarga lain')],
  ]

  return (
    <section className="page wide home">
      <header className="page-head">
        <p className="kicker">{now.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>{hello}, {family.members[family.role]!.name}</h1>
        <p className="home-family"><span>{familyName(family.name, t)}</span><RoadmapState family={family} /></p>
      </header>

      <section className="next-card" aria-label={t('Next step', 'Langkah berikutnya')}>
        <div>
          <p className="cap">{first ? t('Next step', 'Langkah berikutnya') : t('All done for now', 'Semua selesai')}</p>
          <h2>{next.title}</h2>
          <p>{next.text}</p>
        </div>
        <Link className="btn" to={next.to}>{next.action}<Icon name="arrow" size={16} /></Link>
        {more.length > 0 && <p className="also-next">{t('Also open:', 'Juga terbuka:')} {more.map(n => <Link key={n.to} className="link" to={n.to}>{n.title}</Link>)}</p>}
      </section>

      <StepStrip />

      <div className="stats">
        <p className="tile"><span>{t('Guided steps', 'Langkah panduan')}</span><strong>{finished}<small>/{guided.length}</small></strong>{share(finished, guided.length)}</p>
        <p className="tile"><span>{t('Missions', 'Misi')}</span><strong>{drawn.missions.length}</strong><small>{draft ? t('that you can read now', 'yang bisa Anda baca saat ini') : t('on the published roadmap', 'di peta jalan yang terbit')}</small></p>
        <p className="tile"><span>{t('Milestones done', 'Milestone selesai')}</span><strong>{done}<small>/{steps.length}</small></strong>{share(done, steps.length)}</p>
        <p className="tile"><span>{t('Years to our horizon', 'Tahun menuju cakrawala')}</span><strong>{years}</strong><small>{t('until', 'sampai')} {horizonYear(family)}</small></p>
      </div>

      <div className="cols wide-left">
        <section>
          <div className="sec-row">
            <h2 className="sec">{t('Missions', 'Misi')}</h2>
            <span className="btnrow"><button className="key sm" disabled={busy} onClick={write}><Icon name="plus" size={15} />{t('Add', 'Tambah')}</button><Link className="link" to="/missions">{t('See all', 'Lihat semua')}</Link></span>
          </div>
          <MissionTable family={drawn} />
          <blockquote className="vision-quote">
            <span className="cap">{t('Our vision', 'Visi kami')}{family.vision && ` · ${family.vision.horizonYear}`}</span>
            {family.vision?.statement ?? <Link className="link" to="/vision">{t('Write where this journey should take you', 'Tulis ke mana perjalanan ini membawa Anda')}</Link>}
          </blockquote>
        </section>
        <div className="col home-side">
          <div className="panel idle"><h2 className="sec">{t('Recent activity', 'Aktivitas terbaru')}</h2><Activities activity={family.activity.slice(0, 5)} /><ComingUp family={family} /></div>
          <nav className="panel" aria-label={t('Shortcuts', 'Pintasan')}>
            <h2 className="sec">{t('Shortcuts', 'Pintasan')}</h2>
            <div className="shortcuts">{shortcuts.map(([to, icon, name]) => <Link key={to} to={to}><Icon name={icon} />{name}</Link>)}</div>
          </nav>
        </div>
      </div>
    </section>
  )
}

/** The missions as a table. A row opens in the right panel. */
function MissionTable({ family }: { family: PublicFamily }) {
  const { t } = useLang(), { selection, select, clear } = useDesk(), seen = view.use(), chosen = missionOf(selection)
  const owner = (m: PublicFamily['missions'][number]) => (m.shared ? 'both' : m.by)
  // Whoever is looked at comes first.
  const missions = seen === 'both' ? family.missions : family.missions.toSorted((a, b) => Number(owner(a) !== seen) - Number(owner(b) !== seen))
  if (!missions.length) return <p className="empty">{t('No missions yet. Yours appear here as you write them.', 'Belum ada misi. Misi Anda muncul di sini saat ditulis.')}</p>
  return (
    <table className="db">
      <thead><tr><th>{t('Mission', 'Misi')}</th><th>{t('Whose', 'Milik')}</th><th>{t('Flag', 'Tanda')}</th><th className="wide-only">{t('Category', 'Kategori')}</th><th>{t('Starts', 'Mulai')}</th><th className="wide-only">{t('Takes', 'Lama')}</th><th className="wide-only">{t('Progress', 'Kemajuan')}</th></tr></thead>
      <tbody>
        {missions.map(m => (
          <tr key={m.id} data-by={owner(m)} className={m.id === chosen ? 'on' : ''} onClick={() => (m.id === chosen ? clear(true) : select({ kind: 'mission', id: m.id }))}>
            <td><button aria-pressed={m.id === chosen}>{m.title || t('Untitled mission', 'Misi tanpa judul')}</button></td>
            <td><OwnerMark family={family} mission={m} /></td><td><FlagMark flag={m.flag} /></td><td className="wide-only">{categoryName(m.category, t)}</td>
            <td>{yearAndMonth(m.startYear, m.startMonth, t)}</td><td className="wide-only">{duration(m.years, t)}</td>
            <td className="wide-only"><span className="bar" role="img" aria-label={`${Math.round(progress(m) * 100)}%`}><i style={{ width: `${progress(m) * 100}%` }} /></span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
