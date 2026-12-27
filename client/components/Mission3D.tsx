import { useEffect, useRef, useState } from 'react'
import { valueName } from '../../shared/names.ts'
import type { PublicValue, WrittenMission } from '../../shared/types.ts'
import { FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { durationShort } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { FlagMark } from './marks.tsx'
import type { Controls, Place, Scene3D } from './Scene3D.tsx'

type Seen = Pick<WrittenMission, 'title' | 'description' | 'flag' | 'must' | 'want' | 'can' | 'valueIds' | 'outcome' | 'milestones'>
type Point = { place: Place; kind: string; label: string; text: string }

/** The button in a mission's drawer, and the view it opens. */
export function View3D(props: { mission: Seen; values: PublicValue[] }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  return <>
    <button className="btn ghost sm" onClick={() => setOpen(true)}>{t('View in 3D', 'Lihat 3D')}</button>
    {open && <Mission3D {...props} onClose={() => setOpen(false)} />}
  </>
}

/** A mission as three rings. The picture is only a picture: every point is also a button in the page. */
function Mission3D({ mission: m, values, onClose }: { mission: Seen; values: PublicValue[]; onClose(): void }) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null), labels = useRef<HTMLDivElement>(null)
  const controls = useRef<Controls | null>(null)
  const [Scene, setScene] = useState<typeof Scene3D | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'no-webgl' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)

  const title = m.title || t('Untitled mission', 'Misi tanpa judul')
  const points: Point[] = [
    { place: 'mission', kind: t('Mission objective', 'Tujuan misi'), label: title, text: m.description },
    ...FLAGS.map((f): Point => {
      const { label, layer, question, hint } = flagInfo(f, t)
      return { place: f, kind: layer, label: `${label} · ${m[f]}/10`, text: `${question} ${hint}` }
    }),
    ...values.filter(v => m.valueIds.includes(v.id)).map((v): Point => ({ place: 'value', kind: t('Family value', 'Nilai keluarga'), label: valueName(v, t), text: '' })),
    ...(m.outcome.trim() ? [{ place: 'around', kind: t('Expected outcome', 'Hasil yang diharapkan'), label: t('Outcome', 'Hasil'), text: m.outcome } as const] : []),
    ...m.milestones.map((s): Point => ({
      place: 'around', kind: `Milestone · ${t('after', 'setelah')} ${durationShort(s.after, t)}`, label: s.title || 'Milestone', text: s.done ? t('Done', 'Selesai') : '',
    })),
  ]
  const shown = picked === null ? null : points[picked]
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal() }, [])
  useEffect(() => {
    let gone = false
    setState('loading')
    // ponytail: some browsers remember a file that failed to load until the page is reloaded, so there "Try again" may need a reload.
    import('./Scene3D.tsx').then(loaded => {
      if (gone) return
      if (!loaded.canDraw()) return setState('no-webgl')
      setScene(() => loaded.Scene3D)
    }, () => { if (!gone) setState('failed') })
    return () => { gone = true }
  }, [attempt])

  const close = () => dialog.current!.close()
  const broken = state === 'no-webgl' || state === 'failed'
  // It opens inside a drawer, and React hands a closing dialog on to the one around it, which would close too.
  return (
    <dialog ref={dialog} className="modal-box m3d" aria-labelledby="m3d-kind" onClose={e => { e.stopPropagation(); onClose() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <header className="dr-head">
        <div><p className="kicker" id="m3d-kind">{t('Mission in three layers', 'Misi dalam tiga lapisan')}</p><h2>{title}</h2></div>
        <button className="ic x" onClick={close} aria-label={t('Close', 'Tutup')}>×</button>
      </header>
      <div className="m3d-grid">
        <div className="m3d-stage" aria-busy={state === 'loading'}>
          {/* Made again when a name changes, such as by a partner's edit arriving, because the names are measured once. */}
          {Scene && <Scene key={JSON.stringify(points.map(p => [p.place, p.label]))} weights={m} flag={m.flag} places={points.map(p => p.place)} labels={labels} still={matchMedia('(prefers-reduced-motion: reduce)').matches} controls={controls} onReady={() => setState('ready')} />}
          <div className="m3d-labels" ref={labels} hidden={broken} style={{ visibility: state === 'ready' ? undefined : 'hidden' }}>
            {points.map((p, i) => (
              <button key={i} className={`${p.place === 'mission' ? 'core' : p.place in m ? 'ring' : ''} ${picked === i ? 'on' : ''}`} aria-pressed={picked === i} onClick={() => setPicked(i)}>{p.label}</button>
            ))}
          </div>
          {state === 'no-webgl' && <p className="empty">{t('This browser cannot draw the 3D view.', 'Peramban ini tidak dapat menampilkan 3D.')}</p>}
          {state === 'failed' && (
            <div className="empty" role="alert">
              <p>{t('The 3D view could not load. Check your connection and try again. Everything else works without it.', 'Tampilan 3D gagal dimuat. Periksa koneksi lalu coba lagi. Fitur lain tetap berjalan.')}</p>
              <button className="btn sm" onClick={() => setAttempt(n => n + 1)}>{t('Try again', 'Coba lagi')}</button>
            </div>
          )}
          {!broken && <>
            <p className="m3d-hint cap">{t('Drag to rotate · scroll to zoom', 'Seret untuk memutar · gulir untuk memperbesar')}</p>
            <div className="m3d-zoom">
              <button className="ic" onClick={() => controls.current?.turn(-0.35, 0)} aria-label={t('Turn left', 'Putar ke kiri')}>‹</button>
              <button className="ic" onClick={() => controls.current?.turn(0.35, 0)} aria-label={t('Turn right', 'Putar ke kanan')}>›</button>
              <button className="ic" onClick={() => controls.current?.zoom(1.4)} aria-label={t('Zoom out', 'Perkecil')}>−</button>
              <button className="ic" onClick={() => controls.current?.zoom(-1.4)} aria-label={t('Zoom in', 'Perbesar')}>+</button>
            </div>
          </>}
        </div>
        <aside>
          <ol className="layers">
            {FLAGS.map(f => (
              <li key={f} className={m.flag === f ? 'on' : ''}>
                <span className="cap">{flagInfo(f, t).layer}</span><FlagMark flag={f} /><span className="bar"><i style={{ width: `${m[f] * 10}%` }} /></span><b>{m[f]}</b>
              </li>
            ))}
          </ol>
          <div className="m3d-info" role="status">
            {shown ? <><p className="cap">{shown.kind}</p><h3>{shown.label}</h3>{shown.text && <p>{shown.text}</p>}</>
              : !broken && <p className="quiet">{t('Select a point in the diagram to read it. The large ball in the middle is the mission. Golden balls are family values. Dark balls are the outcome and milestones.', 'Pilih titik pada diagram untuk membacanya. Bola besar di tengah adalah misi. Bola emas adalah nilai keluarga. Bola gelap adalah hasil dan milestone.')}</p>}
          </div>
        </aside>
      </div>
    </dialog>
  )
}
