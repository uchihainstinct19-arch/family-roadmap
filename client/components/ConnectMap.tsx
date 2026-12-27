import { horizonYear } from '../../shared/names.ts'
import type { Column, PublicFamily, PublicMission } from '../../shared/types.ts'
import { columnInfo } from '../../shared/vocabulary.ts'
import { durationShort } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { Icon } from './Icon.tsx'

const SHOWN = 4

function Branch({ column, side, missions, onMission }: { column: Column; side: 'l' | 'r'; missions: PublicMission[]; onMission(m: PublicMission): void }) {
  const { t } = useLang()
  const { title, icon } = columnInfo(column, t)
  return (
    <section className={`branch ${side}`} aria-label={title}>
      <div className="node"><Icon name={icon} size={20} /><span>{title}</span><em>{missions.length}</em></div>
      <ul className="br-list">
        {missions.slice(0, SHOWN).map(m => {
          const next = m.milestones.find(s => !s.done)
          return (
            <li key={m.id}>
              <button onClick={() => onMission(m)}>
                <span className="br-y">{durationShort(m.years, t)}</span>
                <span className="br-t"><b>{m.title}</b>{next?.title && <i>→ {next.title}</i>}</span>
              </button>
            </li>
          )
        })}
        {!missions.length && <li className="none">{t('Nothing here yet', 'Belum ada')}</li>}
        {missions.length > SHOWN && <li className="none">{t(`+${missions.length - SHOWN} more`, `+${missions.length - SHOWN} lagi`)}</li>}
      </ul>
    </section>
  )
}

/** The vision at the centre, missions branching out by priority. */
export function ConnectMap({ family, onMission }: { family: PublicFamily; onMission(m: PublicMission): void }) {
  const { t } = useLang()
  const { vision } = family
  const branch = (column: Column, side: 'l' | 'r') =>
    <Branch column={column} side={side} missions={family.missions.filter(m => m.column === column)} onMission={onMission} />
  return (
    <div className="cmap">
      <div className="cm-col l">{branch('must', 'l')}{branch('could', 'l')}</div>
      <div className="cm-mid">
        <div className="cm-core">
          <span>{t('One family vision', 'Satu visi keluarga')}</span>
          <b>{vision ? vision.title || t('Our vision', 'Visi kami') : t('No vision written yet', 'Visi belum ditulis')}</b>
          {vision && <i>{horizonYear(family)}</i>}
        </div>
      </div>
      <div className="cm-col r">{branch('want', 'r')}{branch('later', 'r')}</div>
      <div className="cm-filter">
        <Icon name="filter" size={20} />
        <div>
          <b>{t('Filter', 'Saringan')}</b>
          <i>{t('“Does this mission connect to our vision?”', '“Apakah misi ini terhubung dengan visi kita?”')}</i>
          <span>{t('No connection = no priority', 'Tidak terhubung = bukan prioritas')}</span>
        </div>
      </div>
    </div>
  )
}
