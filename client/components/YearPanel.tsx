import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import type { TimelineData } from '../../shared/timeline.ts'
import { orderValues } from '../../shared/names.ts'
import { endYear } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { MissionFacts, Step } from './MissionFacts.tsx'
import { OwnerMark, ValueTags } from './marks.tsx'

/** Everything that happens in one year, opened under the timeline. */
export function YearPanel({ family, data, year, onMission, onClose }: {
  family: PublicFamily; data: TimelineData; year: number; onMission(m: PublicMission): void; onClose(): void
}) {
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
          <ul className="also">{underWay.map(m => <li key={m.id}><button className="link" onClick={() => onMission(m)}>{m.title}</button></li>)}</ul>
        </>}
        <button className="btn ghost sm" onClick={onClose}>{t('Back to the whole journey', 'Kembali ke seluruh perjalanan')}</button>
      </div>
      <div className="tld-body">
        {missions.map(m => (
          <article className="tld-m" key={m.id}>
            <h3>{m.title}</h3>
            <MissionFacts family={family} mission={m} year={year} />
            <p><button className="link" onClick={() => onMission(m)}>{t('Open mission', 'Buka misi')}</button></p>
          </article>
        ))}
        {steps.length > 0 && (
          <article className="tld-m">
            <header><h3>{missions.length ? t('Also this year', 'Juga tahun ini') : t('Steps this year', 'Milestone tahun ini')}</h3></header>
            <ul className="acts">
              {steps.map(({ mission, milestone }) => (
                <li className="this" key={milestone.id}>
                  <Step mission={mission} step={milestone} />
                  <button className="link sub-link" onClick={() => onMission(mission)}><OwnerMark family={family} mission={mission} /> {mission.title}</button>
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
