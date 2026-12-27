import type { Alignment } from '../../shared/alignment.ts'
import { useLang } from '../lib/lang.tsx'
import { Pips } from './marks.tsx'

/** The level of a mission, and what each factor adds to it. */
export function AlignmentBox({ alignment: a }: { alignment: Alignment }) {
  const { t } = useLang()
  const vision = a.parts.some(p => p.factor === 'vision')
  const sentence = vision
    ? [t('Loosely connected to the vision', 'Kurang terhubung dengan visi'), t('Supports the vision', 'Mendukung visi'), t('Strongly supports the vision', 'Sangat mendukung visi')]
    : [t('Loosely connected to your values', 'Kurang terhubung dengan nilai Anda'), t('Supports your values', 'Mendukung nilai Anda'), t('Strongly supports your values', 'Sangat mendukung nilai Anda')]
  const factor = {
    vision: t('Family vision', 'Visi keluarga'), values: t('Family values', 'Nilai keluarga'), importance: t('Personal importance', 'Kepentingan pribadi'),
    feasibility: t('Feasibility', 'Kelayakan'), time: t('Time', 'Waktu'),
  }
  return (
    <div role="group" aria-label={t('Alignment', 'Keselarasan')}>
      <p className="align-total"><Pips alignment={a} /><strong>{sentence[a.level - 1]}</strong><span className="cap">{a.total} / 100</span></p>
      <ul className="align-rows">
        {a.parts.map(p => <li key={p.factor}><span>{factor[p.factor]}</span><span className="bar"><i style={{ width: `${Math.round(p.part * 100)}%` }} /></span></li>)}
      </ul>
    </div>
  )
}
