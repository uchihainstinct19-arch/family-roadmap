import { alignment } from '../../shared/alignment.ts'
import { orderValues, valueName } from '../../shared/names.ts'
import type { Role, WrittenMission } from '../../shared/types.ts'
import { categoryName } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { missionOf, useDesk } from '../lib/desk.tsx'
import { useFacts } from '../lib/facts.ts'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'
import { FlagMark, Pips } from './marks.tsx'

const VALUES = 3

/** One mission as a card with the color of its flag at its edge. */
export function MissionCard({ mission: m, by }: { mission: WrittenMission; by?: Role }) {
  const { t } = useLang()
  const { selection, select, clear } = useDesk()
  const facts = useFacts()
  const on = missionOf(selection) === m.id
  const values = orderValues(facts.values).filter(v => m.valueIds.includes(v.id))
  return (
    <button className={`mcard clay ${m.flag}`} data-by={m.shared ? 'both' : by} aria-pressed={on} onClick={() => (on ? clear(true) : select({ kind: 'mission', id: m.id }))}>
      <b className="mcard-title">{m.title || t('Untitled mission', 'Misi tanpa judul')}</b>
      {by && <span className="vb-who">{(m.shared ? ['wife', 'husband'] as const : [by]).map(r => <Avatar key={r} role={r} label="" />)}</span>}
      <span className="mrow-meta"><FlagMark flag={m.flag} /><span>{categoryName(m.category, t)}</span><span className="dur">{duration(m.years, t)}</span></span>
      {values.length > 0 && <span className="tagrow">{values.slice(0, VALUES).map(v => <span key={v.id} className="tag">{valueName(v, t)}</span>)}{values.length > VALUES && <span className="tag">+{values.length - VALUES}</span>}</span>}
      <Pips alignment={alignment(m, facts)} />
    </button>
  )
}
