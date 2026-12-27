import type { ReactNode } from 'react'
import type { Alignment } from '../../shared/alignment.ts'
import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import { categoryName, FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { yearAndMonth } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { AlignmentBox } from './AlignmentBox.tsx'
import { FlagMark } from './marks.tsx'
import { View3D } from './Mission3D.tsx'
import { MissionFacts } from './MissionFacts.tsx'

/** One mission, to read. */
export function MissionDetails({ family, mission: m, step, written, note }: {
  family: PublicFamily; mission: PublicMission; step?: string
  /** What its author gave it, where the partner may see that. */
  written?: { importance: number; alignment: Alignment }; note?: ReactNode
}) {
  const { t } = useLang()
  return (
    <div className="facts">
      <p className="cap">{t('Mission', 'Misi')}</p>
      <h2>{m.title || t('Untitled mission', 'Misi tanpa judul')}</h2>
      <MissionFacts family={family} mission={m} step={step} />
      <section>
        <p className="cap">{t('Classification', 'Klasifikasi')}</p>
        <div className="cls">
          {FLAGS.map(f => (
            <div key={f} className={`cls-row ${m.flag === f ? 'on' : ''}`}>
              <span className="cls-pick"><FlagMark flag={f} /></span>
              <span className="range"><span className="bar"><i style={{ width: `${m[f] * 10}%` }} /></span><output aria-label={flagInfo(f, t).question}>{m[f]}</output></span>
            </div>
          ))}
        </div>
        <p className="quiet">{categoryName(m.category, t)} · {t('starts in', 'mulai')} {yearAndMonth(m.startYear, m.startMonth, t)}</p>
      </section>
      {written && (
        <section>
          <p className="cap">{t('Personal importance', 'Kepentingan pribadi')} · {written.importance} / 5</p>
          <AlignmentBox alignment={written.alignment} />
        </section>
      )}
      {note && <p className="lock-note">{note}</p>}
      <View3D mission={m} values={family.values} />
    </div>
  )
}
