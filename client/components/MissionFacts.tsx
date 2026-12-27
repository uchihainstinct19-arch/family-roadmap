import { useState } from 'react'
import { useLocation } from 'react-router'
import type { PublicFamily, PublicMilestone, PublicMission } from '../../shared/types.ts'
import { begun } from '../../shared/steps.ts'
import { statusLabel } from '../../shared/vocabulary.ts'
import { duration, milestoneYear, progress, yearAndMonth } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { FlagMark, OwnerMark, ValueTags } from './marks.tsx'
import { useToast } from './Toast.tsx'

/** The two of them tick it off once they plan together. For everyone else it only shows. */
export function Step({ mission, step }: { mission: PublicMission; step: PublicMilestone }) {
  const { t } = useLang(), { me, change } = useMe(), toast = useToast(), visiting = useLocation().pathname.startsWith('/f/')
  /** What was just clicked, until the server has it. */
  const [mark, setMark] = useState<boolean | null>(null)
  const family = me?.family, written = family && !visiting && begun(family) ? [...family.written.mine, ...(family.written.partner ?? [])].find(m => m.milestones.some(s => s.id === step.id)) : undefined
  async function tick(done: boolean) {
    setMark(done)
    await change(`/missions/${written!.id}/milestones/${step.id}`, 'PATCH', { done }).catch(() => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.')))
    setMark(null)
  }
  return (
    <label className="check">
      <input type="checkbox" checked={mark ?? step.done} disabled={!written || mark !== null} onChange={e => tick(e.target.checked)} />
      <span className="cap">{yearAndMonth(milestoneYear(mission, step), step.month, t)}</span>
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
