import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { orderValues, valueName } from '../../shared/names.ts'
import { begun } from '../../shared/steps.ts'
import type { Column, PublicFamily } from '../../shared/types.ts'
import { columnInfo, flagInfo } from '../../shared/vocabulary.ts'
import { durationShort } from '../../shared/years.ts'
import { missionOf, useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { useSettle } from '../lib/motion.ts'
import { useToggles } from '../lib/toggles.ts'
import { Avatar } from './Avatar.tsx'
import { useOwnSelected } from './Details.tsx'
import { Icon } from './Icon.tsx'
import { FlagMark } from './marks.tsx'

/** Two on each side of the vision. */
const SIDES: Column[][] = [['must', 'could'], ['want', 'later']]
const FLAG = { must: 'must', want: 'want', could: 'can' } as const

type Edit = {
  /** What the note holds while the two of them write it. */
  note: ReactNode
  /** The values the vision rests on, and choosing them. */
  rests: string[]; rest(id: string): void
}

/**
 * The vision in the middle, the family's values around it, and its missions in groups: by priority once a roadmap is
 * published, by flag before that. Without `edit` it is only to look at.
 */
export function VisionBoard({ family, draft = false, own, edit }: { family: PublicFamily; draft?: boolean; own?: Set<string>; edit?: Edit }) {
  const { t } = useLang()
  const { me, change } = useMe()
  const { selection, select, clear } = useDesk()
  const root = useRef<HTMLDivElement>(null), ties = useRef<SVGSVGElement>(null)
  const chosen = family.missions.find(m => m.id === missionOf(selection)), written = useOwnSelected()
  /** The selected mission, when it can be tied to values here. */
  const open = edit && written && (!written.submitted || (me?.family && begun(me.family))) ? written : undefined
  const [tied, tie] = useToggles(open?.id ?? '', open?.valueIds ?? [], valueIds => change(`/missions/${open!.id}`, 'PATCH', { valueIds }))
  const served = open ? tied : chosen ? chosen.valueIds : edit ? edit.rests : family.vision?.valueIds ?? []
  const { vision } = family, sides = draft ? SIDES.map(s => s.filter(c => c !== 'later')) : SIDES
  const title = (m: { title: string }) => m.title || t('Untitled mission', 'Misi tanpa judul')

  /** Curves from each group to the vision, and from the selected mission to what it serves. */
  const draw = () => {
    if (!root.current) return
    const o = root.current.getBoundingClientRect()
    for (const path of ties.current!.children) {
      const [a, b] = path.getAttribute('data-way')!.split(' ').map(k => root.current!.querySelector(`[data-tie="${k}"]`)!.getBoundingClientRect())
      const beside = a.right < b.left || b.right < a.left
      const [ax, bx] = beside ? (a.right < b.left ? [a.right, b.left] : [a.left, b.right]) : [(a.left + a.right) / 2, (b.left + b.right) / 2]
      const [ay, by] = beside || (a.bottom >= b.top && b.bottom >= a.top) ? [(a.top + a.bottom) / 2, (b.top + b.bottom) / 2] : a.bottom < b.top ? [a.bottom, b.top] : [a.top, b.bottom]
      const [x1, y1, x2, y2] = [ax - o.left, ay - o.top, bx - o.left, by - o.top].map(Math.round), mx = (x1 + x2) / 2, my = (y1 + y2) / 2
      path.setAttribute('d', `M${x1} ${y1}C${beside ? `${mx} ${y1} ${mx} ${y2}` : `${x1} ${my} ${x2} ${my}`} ${x2} ${y2}`)
    }
  }
  const drawn = useRef(draw)
  drawn.current = draw
  useLayoutEffect(draw)
  useSettle(root, 'data-card', family.missions.map(m => m.id + m.column).join())
  useEffect(() => {
    const resized = new ResizeObserver(() => drawn.current())
    resized.observe(root.current!)
    return () => resized.disconnect()
  }, [])
  // The board may be laid out anew when the panel opens beside it.
  useEffect(() => { if (chosen) root.current!.querySelector('.vb-m[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }) }, [chosen?.id])

  // While the note is written it is tall, so all of them lie above it, in sight. Otherwise half of them lie below.
  const values = orderValues(family.values), half = edit ? values.length : Math.ceil(values.length / 2)
  const chip = (id: string, name: string) => {
    const on = served.includes(id)
    if (!edit) return <span key={id} data-tie={id} className={`tag ${on ? 'serves' : ''}`}>{name}</span>
    return <button key={id} data-tie={id} className={`tag ${on ? 'on serves' : ''}`} aria-pressed={on} disabled={Boolean(chosen && !open)} onClick={() => (open ? tie(id) : edit.rest(id))}>{name}</button>
  }
  return (
    <div ref={root} className="vb">
      <div className="vb-mid">
        <div className="vb-note note-paper" data-tie="vision">
          {edit?.note ?? <>
            <p className="cap">{t('One family vision', 'Satu visi keluarga')}{vision && ` · ${vision.horizonYear}`}</p>
            <h2>{vision ? vision.title || t('Our vision', 'Visi kami') : t('No vision written yet', 'Visi belum ditulis')}</h2>
            {vision && <p className="vb-words">{vision.statement}</p>}
          </>}
        </div>
        {edit && values.length > 0 && (
          <p className="vb-hint quiet">{open ? t(`Tap a value to tie “${title(open)}” to it, or to untie it.`, `Ketuk nilai untuk menghubungkannya dengan “${title(open)}”, atau melepasnya.`)
            : chosen ? t('The golden values are the ones this mission serves.', 'Nilai berwarna emas adalah yang didukung misi ini.')
              : t('Tap the values this vision rests on.', 'Ketuk nilai yang menopang visi ini.')}</p>
        )}
        <div className="vb-values" role="group" aria-label={t('Family values', 'Nilai keluarga')}>
          {[values.slice(0, half), values.slice(half)].map((row, i) => row.length > 0 && <div key={i} className="tagrow">{row.map(v => chip(v.id, valueName(v, t)))}</div>)}
        </div>
      </div>
      {sides.map((side, i) => (
        <div key={i} className="vb-side">
          {side.map(c => {
            const here = family.missions.filter(m => m.column === c), flag = c !== 'later' && FLAG[c]
            return (
              <section key={c} className="vb-group" aria-label={draft && flag ? flagInfo(flag, t).label : columnInfo(c, t).title}>
                <h2 data-tie={`to-${c}`}>{draft && flag ? <FlagMark flag={flag} /> : <><Icon name={columnInfo(c, t).icon} size={18} />{columnInfo(c, t).title}</>}<em>{here.length}</em></h2>
                <ul>
                  {here.map(m => {
                    const next = m.milestones.find(s => !s.done && s.title)
                    return (
                      <li key={m.id} data-card={m.id} data-by={m.shared ? 'both' : m.by}>
                        <button className={`vb-m clay ${m.flag}`} data-tie={m.id} aria-pressed={m === chosen} onClick={() => (m === chosen ? clear(true) : select({ kind: 'mission', id: m.id }))}>
                          <b>{title(m)}</b>
                          <span className="vb-who">{(m.shared ? ['wife', 'husband'] as const : [m.by]).map(r => <Avatar key={r} role={r} label="" />)}</span>
                          <small>{own?.has(m.id) && <><Icon name="lock" size={12} /><span className="sr">{t('only you can see this', 'hanya Anda yang dapat melihatnya')}</span></>}{durationShort(m.years, t)}{next && <i> → {next.title}</i>}</small>
                        </button>
                      </li>
                    )
                  })}
                  {!here.length && <li className="quiet">{t('Nothing here yet', 'Belum ada')}</li>}
                </ul>
              </section>
            )
          })}
        </div>
      ))}
      <p className="vb-ask"><i>{t('“Does this mission connect to our vision?”', '“Apakah misi ini terhubung dengan visi kita?”')}</i><span>{t('No connection = no priority', 'Tidak terhubung = bukan prioritas')}</span></p>
      <svg className="ties" ref={ties} aria-hidden="true">
        {sides.flat().map(c => <path key={c} className="vb-line" data-way={`to-${c} vision`} />)}
        {chosen && [...served.filter(id => family.values.some(v => v.id === id)), ...(vision?.statement ? ['vision'] : [])].map(id => <path key={id} data-to={id} data-way={`${chosen.id} ${id}`} />)}
      </svg>
    </div>
  )
}
