import type { PublicFamily, PublicMilestone, PublicMission } from '../../shared/types.ts'
import type { TimelineData } from '../../shared/timeline.ts'
import { orderValues } from '../../shared/names.ts'
import { statusLabel } from '../../shared/vocabulary.ts'
import { duration, endYear, milestoneYear, progress } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { FlagMark, OwnerMark, ValueTags } from './marks.tsx'

function Step({ mission, step }: { mission: PublicMission; step: PublicMilestone }) {
  const { t } = useLang()
  return (
    <label className="check">
      <input type="checkbox" checked={step.done} disabled readOnly />
      <span className="cap">{milestoneYear(mission, step)}</span>
      <span>{step.title || t('Milestone', 'Milestone')}</span>
    </label>
  )
}

function Mission({ family, mission: m, year }: { family: PublicFamily; mission: PublicMission; year: number }) {
  const { t } = useLang()
  const steps = m.milestones.length, done = m.milestones.filter(s => s.done).length
  return (
    <article className="tld-m">
      <header>
        <h3>{m.title}</h3>
        <p className="card-meta">
          <OwnerMark family={family} mission={m} /><FlagMark flag={m.flag} /><span className="dur">{duration(m.years, t)}</span>
          <span className="cap">{statusLabel(m.status, t)}</span>
        </p>
      </header>
      {m.description && <p>{m.description}</p>}
      <div className="prog">
        <span className="bar"><i style={{ width: `${Math.round(progress(m) * 100)}%` }} /></span>
        <span className="cap">{steps ? t(`${done} / ${steps} step${steps === 1 ? '' : 's'}`, `${done} / ${steps} milestone`) : statusLabel(m.status, t)}</span>
      </div>
      {steps > 0 && <>
        <p className="cap sub">{t('Key activities', 'Kegiatan utama')}</p>
        <ul className="acts">
          {m.milestones.map(s => <li key={s.id} className={milestoneYear(m, s) === year ? 'this' : ''}><Step mission={m} step={s} /></li>)}
        </ul>
      </>}
      {m.valueIds.length > 0 && <><p className="cap sub">{t('Family values', 'Nilai keluarga')}</p><ValueTags family={family} ids={m.valueIds} /></>}
      {m.outcome && <><p className="cap sub">{t('Expected outcome', 'Hasil yang diharapkan')}</p><p className="outcome">{m.outcome}</p></>}
    </article>
  )
}

/** Everything that happens in one year, opened under the timeline. */
export function YearPanel({ family, data, year, onClose }: { family: PublicFamily; data: TimelineData; year: number; onClose(): void }) {
  const { t } = useLang()
  const items = data.items[year] ?? []
  const missions = items.flatMap(i => (i.type === 'mission' ? [i.mission] : []))
  // Milestones of a mission that ends this year are already listed with it.
  const steps = items.flatMap(i => (i.type === 'milestone' && !missions.includes(i.mission) ? [i] : []))
  const underWay = family.missions.filter(m => m.startYear <= year && endYear(m) >= year && !missions.includes(m) && !steps.some(s => s.mission === m))
  const into = year - data.start
  const { vision } = family

  return (
    <>
      <div className="tld-year">
        <span className="cap">{into === 0 ? t('Where we begin', 'Titik awal kami') : t(`${into} ${into === 1 ? 'year' : 'years'} into the journey`, `Tahun ke-${into} perjalanan`)}</span>
        <strong>{year}</strong>
        {underWay.length > 0 && <>
          <p className="cap sub">{t('Also under way', 'Juga berjalan')}</p>
          <ul className="also">{underWay.map(m => <li key={m.id}>{m.title}</li>)}</ul>
        </>}
        <button className="btn ghost sm" onClick={onClose}>{t('Back to the whole journey', 'Kembali ke seluruh perjalanan')}</button>
      </div>
      <div className="tld-body">
        {missions.map(m => <Mission key={m.id} family={family} mission={m} year={year} />)}
        {steps.length > 0 && (
          <article className="tld-m">
            <header><h3>{missions.length ? t('Also this year', 'Juga tahun ini') : t('Steps this year', 'Milestone tahun ini')}</h3></header>
            <ul className="acts">
              {steps.map(({ mission, milestone }) => (
                <li className="this" key={milestone.id}>
                  <Step mission={mission} step={milestone} />
                  <span className="sub-link"><OwnerMark family={family} mission={mission} /> {mission.title}</span>
                </li>
              ))}
            </ul>
          </article>
        )}
        {items.some(i => i.type === 'start') && (
          <article className="tld-m">
            <header><h3>{t('Foundation', 'Fondasi')}</h3></header>
            <p>{t('Where the journey begins.', 'Tempat perjalanan dimulai.')}</p>
            {family.values.length > 0 && <>
              <p className="cap sub">{t('The values we start from', 'Nilai awal kami')}</p>
              <ValueTags family={{ ...family, values: orderValues(family.values) }} ids={family.values.map(v => v.id)} />
            </>}
          </article>
        )}
        {vision && items.some(i => i.type === 'vision') && (
          <article className="tld-m gold">
            <header><h3>{vision.title || t('Our family vision', 'Visi keluarga kami')}</h3><p className="cap">{t('Vision horizon', 'Cakrawala visi')}</p></header>
            <p className="outcome">{vision.statement}</p>
            <ValueTags family={family} ids={vision.valueIds} />
          </article>
        )}
      </div>
    </>
  )
}
