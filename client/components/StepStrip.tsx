import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { stepStates, type StepId } from '../../shared/steps.ts'
import type { T } from '../../shared/types.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily } from '../lib/me.tsx'

const stepName = (id: StepId, t: T) => ({
  family: t('Family setup', 'Keluarga'), vision: t('Family vision', 'Visi keluarga'), missions: t('Individual missions', 'Misi pribadi'),
  ready: t('Partner readiness', 'Kesiapan pasangan'), compare: t('Mission comparison', 'Perbandingan misi'),
  review: t('Priority review', 'Tinjauan prioritas'), plan: t('Yearly roadmap', 'Peta jalan tahunan'),
})[id]

/** The guided steps as a small timeline, with the page one is on, if it is one of them. */
export function StepStrip({ current }: { current?: StepId }) {
  const { t } = useLang()
  const family = useFamily(), states = stepStates(family), seen = current ?? states.findLast(s => s.state === 'open')?.id
  const here = useRef<HTMLElement>(null)
  useEffect(() => {
    const strip = here.current?.closest('nav')
    if (strip) strip.scrollLeft = Math.max(0, here.current!.offsetLeft - 24)
  }, [seen])
  return (
    <nav className="steps" aria-label={t('Steps', 'Langkah')}>
      {states.map(({ id, state }, i) => {
        const what = <>
          <i /><span>0{i + 1}</span>
          <b>{stepName(id, t)}{id === 'vision' && <> <em>{t('optional', 'opsional')}</em></>}</b>
          {state !== 'open' && <span className="sr">{state === 'done' ? t('done', 'selesai') : t('locked', 'terkunci')}</span>}
        </>
        const look = `step ${state} ${id === current ? 'cur' : ''}`
        return state === 'locked'
          ? <span key={id} className={look} ref={id === seen ? here : undefined} aria-current={id === current ? 'step' : undefined}>{what}</span>
          : <Link key={id} className={look} to={`/${id}`} ref={id === seen ? here as React.RefObject<HTMLAnchorElement> : undefined} aria-current={id === current ? 'step' : undefined}>{what}</Link>
      })}
      <Link className={`step goal ${family.version ? 'done' : ''}`} to="/journey"><i /><span aria-hidden="true">∞</span><b>{t('Our family timeline', 'Linimasa keluarga')}</b></Link>
    </nav>
  )
}
