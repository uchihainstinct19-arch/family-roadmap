import { useEffect, useRef, useState, type ReactNode } from 'react'
import { alignment, type AlignmentFacts } from '../../shared/alignment.ts'
import { orderValues, valueName } from '../../shared/names.ts'
import type { Flag, PublicMilestone, PublicValue, WrittenMission } from '../../shared/types.ts'
import { CATEGORIES, FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { useChoice, useSaved } from '../lib/save.ts'
import { AlignmentBox } from './AlignmentBox.tsx'
import { FlagMark } from './marks.tsx'
import { View3D } from './Mission3D.tsx'
import { SavedField, SaveNote } from './SavedField.tsx'
import { useToast } from './Toast.tsx'

type Save = (patch: object) => Promise<boolean>
type Props = {
  mission: WrittenMission; values: PublicValue[]; facts: AlignmentFacts
  /** Whether it can be changed now. Otherwise the same fields only show it. */
  editable: boolean
  /** Whose it is and in what state, and why it cannot be changed. */
  state: string; note?: ReactNode
  onClose(): void; onDelete(): void
}

/** One mission in a drawer. What is written saves itself. */
export function MissionEditor({ mission: m, values, facts, editable, state, note, onClose, onDelete }: Props) {
  const { t } = useLang()
  const { change, sync } = useMe()
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const [sure, setSure] = useState(false)
  const [added, setAdded] = useState('')
  useEffect(() => {
    if (dialog.current!.open) return
    dialog.current!.showModal()
    if (editable && !m.title) dialog.current!.querySelector<HTMLElement>('input.big')!.focus()
  }, [])
  useEffect(() => { if (added) document.getElementById(`step-${added}`)?.focus() }, [added])
  const close = () => dialog.current!.close()

  const path = `/missions/${m.id}`, name = (field: string) => `mission ${m.id} ${field}`
  /** Submitted or deleted meanwhile, in another tab: then this page has to know. */
  const send = async (path: string, patch: object) => {
    try {
      return await change(path, 'PATCH', patch)
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 409)) sync()
      throw e
    }
  }
  const save: Save = patch => send(path, patch)
  const failed = () => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))

  const category = useChoice(name('category'), m.category, category => save({ category }))
  const flag = useChoice(name('flag'), m.flag, flag => save({ flag }))
  const importance = useChoice(name('importance'), m.importance, importance => save({ importance }))
  const served = useChoice(name('values'), m.valueIds.join(), ids => save({ valueIds: ids ? ids.split(',') : [] }))
  const ids = served.value ? served.value.split(',') : []
  const states = [category.state, flag.state, importance.state, served.state]
  const submitted = editable ? undefined : t('These missions are submitted. Reopen them to change this.', 'Misi ini sudah terkirim. Buka kembali untuk mengubahnya.')
  /** Refused while submitted, and reopened somewhere else since. */
  const kept = submitted ?? t('Not saved: the missions were submitted when you wrote this. To save it now, select the field and leave it again.', 'Belum tersimpan: misi sudah terkirim saat Anda menulis ini. Untuk menyimpannya sekarang, pilih kolom ini lalu tinggalkan lagi.')

  async function addStep() {
    try {
      const { id } = await api<{ id: string }>(`${path}/milestones`, 'POST')
      await sync()
      setAdded(id)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'full') toast(t('Thirty milestones is the most.', 'Paling banyak tiga puluh milestone.'))
      else failed()
    }
  }

  return (
    <dialog ref={dialog} className="drawer" aria-label={m.title || t('Untitled mission', 'Misi tanpa judul')} onClose={onClose} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div className="dr">
        <header className="dr-head">
          <p className="kicker">{t('Mission', 'Misi')} · {state}</p>
          <button className="ic x" onClick={close} aria-label={t('Close', 'Tutup')}>×</button>
        </header>
        {note && <p className="lock-note">{note}</p>}
        <fieldset className="all" disabled={!editable}>
          <SavedField name={name('title')} label={t('Mission title', 'Judul misi')} inputClass="big" maxLength={80} value={m.title} refused={kept}
            placeholder={t('What do you want to see happen?', 'Apa yang ingin Anda wujudkan?')} save={title => save({ title })} />
          <SavedField name={name('description')} label={t('Description', 'Deskripsi')} rows={3} maxLength={500} value={m.description} refused={kept}
            placeholder={t('Why this matters, in a few sentences', 'Mengapa ini penting, dalam beberapa kalimat')} save={description => save({ description })} />
          <div className="frow">
            <label className="field">
              <span>{t('Category', 'Kategori')}</span>
              <select value={category.value} onChange={e => category.choose(e.target.value)}>
                {CATEGORIES.map(c => <option key={c.key} value={c.key}>{t(c.en, c.id)}</option>)}
              </select>
            </label>
            <SavedField name={name('years')} label={t('Years it may take', 'Perkiraan lama (tahun)')} value={String(m.years)} year={{ min: 0, max: 80 }}
              refused={submitted ?? t('From 0 to 80 years.', 'Antara 0 dan 80 tahun.')} save={years => save({ years: whole(years) })} />
            <SavedField name={name('startYear')} label={t('Start year', 'Tahun mulai')} value={String(m.startYear)} year={{ min: 1950, max: 2150 }}
              refused={submitted ?? t('From 1950 to 2150.', 'Antara 1950 dan 2150.')} save={year => save({ startYear: whole(year) })} />
          </div>
          <p className="cap dur-line">{duration(m.years, t)} · {t('starting', 'mulai')} {m.startYear}</p>

          <h3 className="sec">{t('Classification', 'Klasifikasi')}</h3>
          <div className="cls">
            {FLAGS.map(f => <FlagRow key={f} flag={f} chosen={flag.value === f} choose={() => flag.choose(f)} name={name(f)} value={m[f]} refused={submitted} save={v => save({ [f]: v })} />)}
          </div>

          <h3 className="sec">{t('Personal importance', 'Kepentingan pribadi')}</h3>
          <div className="seg imp" role="group" aria-label={t('Personal importance', 'Kepentingan pribadi')}>
            {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={importance.value === n} onClick={() => importance.choose(n)}>{n}</button>)}
          </div>
          <p className="quiet">{t('1 would be nice · 5 matters deeply to me', '1 sekadar ingin · 5 sangat berarti bagi saya')}</p>

          <h3 className="sec">{t('Family values it serves', 'Nilai keluarga yang didukung')}</h3>
          <div className="tagrow">
            {orderValues(values).map(v => {
              const on = ids.includes(v.id)
              return <button key={v.id} className={`tag ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => served.choose((on ? ids.filter(x => x !== v.id) : [...ids, v.id]).join())}>{valueName(v, t)}</button>
            })}
            {!values.length && <span className="quiet">{t('No values yet.', 'Belum ada nilai.')}</span>}
          </div>
          <SaveNote state={states.find(s => s === 'refused' || s === 'failed') ?? 'idle'} refused={submitted} />

          <SavedField name={name('outcome')} className="gap-top" label={t('Expected outcome', 'Hasil yang diharapkan')} rows={2} maxLength={300} value={m.outcome} refused={kept}
            placeholder={t('How will you know it happened?', 'Bagaimana Anda tahu ini sudah tercapai?')} save={outcome => save({ outcome })} />

          <h3 className="sec">{t('Milestones', 'Milestone')} <em>{t('optional', 'opsional')}</em></h3>
          {m.milestones.length > 0 && <ul className="steps-edit">
            {m.milestones.map(s => <StepRow key={s.id} step={s} name={name(s.id)} refused={submitted} save={patch => send(`${path}/milestones/${s.id}`, patch)}
              remove={() => { change(`${path}/milestones/${s.id}`, 'DELETE').catch(failed) }} />)}
          </ul>}
          {editable && <button className="link" onClick={addStep}>+ {t('Add a milestone', 'Tambah milestone')}</button>}
        </fieldset>

        <h3 className="sec">{t('Alignment', 'Keselarasan')}</h3>
        <AlignmentBox alignment={alignment(m, facts)} />

        <footer className="dr-foot">
          {editable && <button className="link danger" onClick={() => { if (sure) onDelete(); else setSure(true) }}>{sure ? t('Delete for good?', 'Hapus permanen?') : t('Delete mission', 'Hapus misi')}</button>}
          <View3D mission={m} values={values} />
          <button className="btn sm" onClick={close}>{t('Done', 'Selesai')}</button>
        </footer>
      </div>
    </dialog>
  )
}

/** An emptied number field means nothing yet, not zero. The server refuses it, and the field says what fits. */
const whole = (text: string) => (text.trim() ? Number(text) : null)

function FlagRow({ flag, chosen, choose, name, value, refused, save }: { flag: Flag; chosen: boolean; choose(): void; name: string; value: number; refused?: string; save(v: number): Promise<boolean> }) {
  const { t } = useLang()
  const { label, question, hint } = flagInfo(flag, t)
  const f = useSaved(name, String(value), v => save(Number(v)))
  return (
    <div className={`cls-row ${chosen ? 'on' : ''}`}>
      <button className="cls-pick" aria-pressed={chosen} onClick={choose}><FlagMark flag={flag} /><span>{question}</span></button>
      <label className="range">
        <span className="sr">{label}</span>
        <input type="range" min={0} max={10} value={f.text} onChange={e => f.onChange(e.target.value)} onFocus={f.onFocus} onBlur={f.onBlur} />
        <output>{f.text}</output>
      </label>
      <SaveNote state={f.state === 'failed' || f.state === 'refused' ? f.state : 'idle'} refused={refused} />
      <p className="quiet">{hint}</p>
    </div>
  )
}

function StepRow({ step, name, refused, save, remove }: { step: PublicMilestone; name: string; refused?: string; save: Save; remove(): void }) {
  const { t } = useLang()
  const title = useSaved(`${name} title`, step.title, title => save({ title }))
  const after = useSaved(`${name} after`, String(step.after), after => save({ after: whole(after) }))
  return (
    <li>
      <label className="after">
        <span>{t('after', 'setelah')}</span>
        <input type="number" inputMode="numeric" min={0} max={80} aria-label={t('Years after the start', 'Tahun setelah mulai')}
          value={after.text} onChange={e => after.onChange(e.target.value)} onFocus={after.onFocus} onBlur={after.onBlur} />
        <span>{t('yr', 'thn')}</span>
      </label>
      <input id={`step-${step.id}`} aria-label={t('Milestone', 'Milestone')} placeholder={t('What happens', 'Apa yang terjadi')} autoComplete="off" maxLength={80}
        value={title.text} onChange={e => title.onChange(e.target.value)} onFocus={title.onFocus} onBlur={title.onBlur} />
      <button className="ic" onClick={remove} aria-label={t('Remove milestone', 'Hapus milestone')}>×</button>
      <SaveNote state={title.state === 'failed' || title.state === 'refused' ? title.state : after.state} refused={refused ?? t('From 0 to 80 years.', 'Antara 0 dan 80 tahun.')} />
    </li>
  )
}
