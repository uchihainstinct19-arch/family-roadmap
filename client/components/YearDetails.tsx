import { orderValues } from '../../shared/names.ts'
import type { TimelineData } from '../../shared/timeline.ts'
import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import { endYear } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { MissionFacts, Step } from './MissionFacts.tsx'
import { OwnerMark, ValueTags } from './marks.tsx'

/** Everything that happens in one year. */
export function YearDetails({ family, data, year, onMission }: { family: PublicFamily; data: TimelineData; year: number; onMission(m: PublicMission): void }) {
  const { t } = useLang()
  const items = data.items[year] ?? []
  const missions = items.flatMap(i => (i.type === 'mission' ? [i.mission] : []))
  // Milestones of a mission that ends this year are already listed with it.
  const steps = items.flatMap(i => (i.type === 'milestone' && !missions.includes(i.mission) ? [i] : []))
  const underWay = family.missions.filter(m => m.startYear <= year && endYear(m) >= year && !missions.includes(m) && !steps.some(s => s.mission === m))
  const into = year - data.start, untitled = t('Untitled mission', 'Misi tanpa judul')
  const { vision } = family

  return (
    <div className="facts">
      <p className="cap">{into === 0 ? t('Where we begin', 'Titik awal kami') : t(`${into} ${into === 1 ? 'year' : 'years'} into the journey`, `Tahun ke-${into} perjalanan`)}</p>
      <h2 className="big-year">{year}</h2>
      {items.some(i => i.type === 'start') && (
        <section>
          <h3>{t('Foundation', 'Fondasi')}</h3>
          <p>{t('Where the journey begins.', 'Tempat perjalanan dimulai.')}</p>
          {family.values.length > 0 && <>
            <p className="cap sub">{t('The values we start from', 'Nilai awal kami')}</p>
            <ValueTags family={{ ...family, values: orderValues(family.values) }} ids={family.values.map(v => v.id)} />
          </>}
        </section>
      )}
      {missions.map(m => (
        <section key={m.id}>
          <h3>{m.title || untitled}</h3>
          <MissionFacts family={family} mission={m} year={year} />
          <p><button className="key sm" onClick={() => onMission(m)}>{t('Open mission', 'Buka misi')}</button></p>
        </section>
      ))}
      {steps.length > 0 && (
        <section>
          <h3>{missions.length ? t('Also this year', 'Juga tahun ini') : t('Steps this year', 'Milestone tahun ini')}</h3>
          <ul className="acts">
            {steps.map(({ mission, milestone }) => (
              <li className="this" key={milestone.id}>
                <Step mission={mission} step={milestone} />
                <button className="link sub-link" onClick={() => onMission(mission)}><OwnerMark family={family} mission={mission} /> {mission.title || untitled}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {vision && items.some(i => i.type === 'vision') && (
        <section className="gold">
          <p className="cap">{t('Vision horizon', 'Cakrawala visi')}</p>
          <h3>{vision.title || t('Our family vision', 'Visi keluarga kami')}</h3>
          <p className="outcome">{vision.statement}</p>
          <ValueTags family={family} ids={vision.valueIds} />
        </section>
      )}
      {underWay.length > 0 && (
        <section>
          <p className="cap">{t('Also under way', 'Juga berjalan')}</p>
          <ul className="also">{underWay.map(m => <li key={m.id}><button className="link" onClick={() => onMission(m)}>{m.title || untitled}</button></li>)}</ul>
        </section>
      )}
    </div>
  )
}
