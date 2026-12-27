import type { Flag, PublicFamily, PublicMission } from '../../shared/types.ts'
import { valueName } from '../../shared/names.ts'
import { flagInfo, roleLabel } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'

export function FlagMark({ flag }: { flag: Flag }) {
  const { t } = useLang()
  return <span className={`flag flag-${flag}`}>{flagInfo(flag, t).label}</span>
}

/** Whose mission it is, by name when the family has one for that role. */
export function OwnerMark({ family, mission }: { family: PublicFamily; mission: PublicMission }) {
  const { t } = useLang()
  const who = mission.shared ? 'both' : mission.by
  return <span className={`by by-${who}`}><i />{who === 'both' ? roleLabel('both', t) : family.members[who]?.name ?? roleLabel(who, t)}</span>
}

export function ValueTags({ family, ids }: { family: PublicFamily; ids: string[] }) {
  const { t } = useLang()
  return <p className="tagrow">{family.values.filter(v => ids.includes(v.id)).map(v => <span className="tag" key={v.id}>{valueName(v, t)}</span>)}</p>
}
