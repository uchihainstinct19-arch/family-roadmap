import type { CSSProperties } from 'react'
import type { Lane } from '../../shared/lanes.ts'
import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import { flagInfo, roleLabel } from '../../shared/vocabulary.ts'
import { duration, milestoneAt, progress } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'
import { Icon } from './Icon.tsx'

export type Placed = {
  lane: Lane
  /** Where the name lies, in pixels from where the mission leaves the line, or null when there is no room. */
  name: { x: number; width: number } | null
  /** The milestones by year: how many share the year before them, and the side its name has room on. */
  /** Whether its beginning and its end are far enough apart to mark both. */
  room: boolean
  steps: { id: string; nth: number; named: 'right' | 'left' | null }[]
}

/** One mission: it leaves the main line in its starting year, runs in its lane, and returns when it completes. */
export function Branch({ family, mission: m, at, start, look, locked, selected, step, onMission, onStep }: {
  family: PublicFamily; mission: PublicMission; at: Placed; start: number
  /** `draft` before anything is published. */
  look: string
  /** Nobody but its author can see it. */
  locked: boolean
  selected: boolean; step: string | null; onMission(): void; onStep(id: string): void
}) {
  const { t } = useLang()
  const { lane: { lane, from, to }, name } = at
  const title = m.title || t('Untitled mission', 'Misi tanpa judul')
  const done = m.status === 'done' || progress(m) === 1
  const people = m.shared ? (['wife', 'husband'] as const) : [m.by]
  const who = m.shared ? roleLabel('both', t) : family.members[m.by]?.name ?? roleLabel(m.by, t)
  return (
    <div
      data-by={m.shared ? 'both' : m.by} className={`br ${m.flag} ${lane > 0 ? 'up' : 'low'} ${look} ${locked ? 'locked' : ''} ${selected ? 'sel' : ''}`} data-mission={m.id}
      style={{ '--d': from - start, '--len': to - from, '--lane': Math.abs(lane) } as CSSProperties}
    >
      <button
        className="br-hit" aria-pressed={selected && !step} onClick={onMission}
        aria-label={[title, duration(m.years, t), who, flagInfo(m.flag, t).label, locked && t('only you can see this', 'hanya Anda yang dapat melihatnya')].filter(Boolean).join(', ')}
      >
        <span className={`br-name ${name ? '' : 'off'}`} style={name ? { left: name.x, maxWidth: name.width } : undefined}>
          {people.map(r => <Avatar key={r} role={r} label="" />)}{locked && <Icon name="lock" size={12} />}<b>{title}</b>
        </span>
      </button>
      {['M0 100C55 100 45 0 100 0', 'M0 0C55 0 45 100 100 100'].map(d => (
        <svg key={d} className="br-end" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} vectorEffect="non-scaling-stroke" onClick={onMission} /></svg>
      ))}
      <span className="br-bar" /><i className="br-tip" />
      {at.room && <i className="br-node" />}<i className={`br-node to ${done ? 'done' : ''}`}>{done && <Icon name="check" size={13} />}</i>
      {at.steps.map(({ id, nth, named }) => {
        const s = m.milestones.find(x => x.id === id)!, label = s.title || 'Milestone'
        return (
          <button
            key={id} className={`bead ${s.done ? 'done' : ''}`} style={{ '--after': Math.min(Math.max(0, milestoneAt(m, s) - from), to - from), '--nth': nth } as CSSProperties}
            aria-pressed={step === id} aria-label={`${label}, ${title}${s.done ? `, ${t('done', 'selesai')}` : ''}`} onClick={() => onStep(id)}
          >
            {s.done && <Icon name="check" size={13} />}<span className={`bead-name ${named ?? 'off'}`}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
