import type { PublicFamily, PublicMilestone, PublicMission } from '../../shared/types.ts'
import { statusLabel } from '../../shared/vocabulary.ts'
import { duration, milestoneYear, progress } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { FlagMark, OwnerMark, ValueTags } from './marks.tsx'

export function Step({ mission, step }: { mission: PublicMission; step: PublicMilestone }) {
  const { t } = useLang()
  return (
    <label className="check">
      <input type="checkbox" checked={step.done} disabled readOnly />
      <span className="cap">{milestoneYear(mission, step)}</span>
      <span>{step.title || t('Milestone', 'Milestone')}</span>
    </label>
  )
}

/** What a mission is and how far it has come, in the right panel. The year or the milestone it was opened from stands out. */
export function MissionFacts({ family, mission: m, year, step }: { family: PublicFamily; mission: PublicMission; year?: number; step?: string }) {
  const { t } = useLang()
  const steps = m.milestones.length, done = m.milestones.filter(s => s.done).length
  return (
    <>
      <p className="card-meta">
        <OwnerMark family={family} mission={m} /><FlagMark flag={m.flag} /><span className="dur">{duration(m.years, t)}</span>
        <span className="cap">{statusLabel(m.status, t)}</span>
      </p>
      {m.description && <p>{m.description}</p>}
      <div className="prog">
        <span className="bar"><i style={{ width: `${Math.round(progress(m) * 100)}%` }} /></span>
        <span className="cap">{steps ? t(`${done} / ${steps} step${steps === 1 ? '' : 's'}`, `${done} / ${steps} milestone`) : statusLabel(m.status, t)}</span>
      </div>
      {steps > 0 && <>
        <p className="cap sub">{t('Key activities', 'Kegiatan utama')}</p>
        <ul className="acts">
          {m.milestones.map(s => <li key={s.id} className={milestoneYear(m, s) === year || s.id === step ? 'this' : ''}><Step mission={m} step={s} /></li>)}
        </ul>
      </>}
      {m.valueIds.length > 0 && <><p className="cap sub">{t('Family values', 'Nilai keluarga')}</p><ValueTags family={family} ids={m.valueIds} /></>}
      {m.outcome && <><p className="cap sub">{t('Expected outcome', 'Hasil yang diharapkan')}</p><p className="outcome">{m.outcome}</p></>}
    </>
  )
}
