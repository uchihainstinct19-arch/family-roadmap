import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { valueKey, valueName } from '../../shared/names.ts'
import type { PublicValue, Quadrant } from '../../shared/types.ts'
import { PRESET_VALUES, QUADRANTS, quadrantInfo } from '../../shared/vocabulary.ts'
import { api, ApiError } from '../lib/api.ts'
import { useDesk } from '../lib/desk.tsx'
import { useDrag } from '../lib/drag.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { useSettle } from '../lib/motion.ts'
import { useScreen } from '../lib/screen.ts'
import { SavedField } from './SavedField.tsx'
import { useToast } from './Toast.tsx'
import { ValueChip, ValuesMatrix } from './ValuesMatrix.tsx'

const TRAY = 'tray'

/** The family's values: add them, sort them by dragging or with buttons, and say why they matter. */
export function ValuesEditor() {
  const { t } = useLang()
  const { change, sync } = useMe()
  const toast = useToast()
  const family = useFamily()
  /** The new order while the server has not answered yet. */
  const [moved, setMoved] = useState<PublicValue[] | null>(null)
  const moves = useRef(0)
  const values = moved ?? family.values
  const { selection, select, clear, detail } = useDesk(), wide = useScreen() === 'desktop'
  const selected = selection?.kind === 'value' ? selection.id : null
  const [own, setOwn] = useState('')
  const box = useDrag<HTMLDivElement>((id, zone, before, dropped) => {
    from(id, dropped)
    move(id, zone === TRAY ? null : zone as Quadrant, before)
  })
  const from = useSettle(box, 'data-drag', values.map(v => v.id + v.quadrant).join())

  const current = values.find(v => v.id === selected)
  const gone = t('That value is no longer here', 'Nilai itu sudah tidak ada')
  useEffect(() => {
    if (!selected || family.values.some(v => v.id === selected)) return
    clear(true)
    toast(gone)
  }, [family.values, selected])

  const failed = (e: unknown) => {
    if (e instanceof ApiError && e.status === 404) { toast(gone); sync() }
    else toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))
  }

  async function move(id: string, quadrant: Quadrant | null, before: string | null) {
    const v = values.find(x => x.id === id)
    if (!v) { toast(gone); return }
    const rest = values.filter(x => x.id !== id), at = before ? rest.findIndex(x => x.id === before) : -1
    rest.splice(at < 0 ? rest.length : at, 0, { ...v, quadrant })
    const turn = ++moves.current
    setMoved(rest)
    await change(`/family/values/${id}`, 'PATCH', { quadrant, before }).catch(failed)
    if (turn === moves.current) setMoved(null)
  }
  async function add(name: string): Promise<boolean> {
    try {
      const { id } = await api<{ id: string }>('/family/values', 'POST', { name })
      await sync()
      // Where the panel would lie over the others that may be added next, it stays closed.
      if (wide) select({ kind: 'value', id })
      return true
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ''
      if (code === 'duplicate') toast(`${name} ${t('is already one of your values', 'sudah ada dalam nilai Anda')}`)
      else if (code === 'full') toast(t('Thirty values is the most. Remove one to add another.', 'Paling banyak tiga puluh nilai. Hapus satu untuk menambah yang lain.'))
      else failed(e)
      return false
    }
  }
  async function addOwn(e: FormEvent) {
    e.preventDefault()
    if (own.trim() && await add(own.trim())) setOwn('')
  }
  function remove(id: string) {
    clear(true)
    change(`/family/values/${id}`, 'DELETE').catch(failed)
  }

  const loose = values.filter(v => !v.quadrant)
  const taken = new Set(values.map(valueKey))
  const edit = { selected, onSelect: (id: string) => (id === selected ? clear(true) : select({ kind: 'value', id })) }
  return (
    <div ref={box}>
      <p className="quiet v-hint">{t('Drag a value into the square where it belongs. Select one to say why it matters, move it, or remove it.', 'Seret nilai ke kotak yang sesuai. Pilih satu untuk menulis alasannya, memindahkan, atau menghapusnya.')}</p>
      <div className="vtray" data-drop={TRAY}>
        <p className="cap">{t('Not placed yet', 'Belum ditempatkan')} · {loose.length}</p>
        <div className="mx-chips">
          {loose.map(v => <ValueChip key={v.id} value={v} edit={edit} />)}
          {PRESET_VALUES.filter(p => !taken.has(p.key)).map(p => <button key={p.key} className="tag add" onClick={() => add(t(p.en, p.id))}>+ {t(p.en, p.id)}</button>)}
        </div>
        <form className="inline" onSubmit={addOwn}>
          <input value={own} onChange={e => setOwn(e.target.value)} maxLength={40} autoComplete="off"
            placeholder={t('Add your own value', 'Tambah nilai Anda sendiri')} aria-label={t('Add your own value', 'Tambah nilai Anda sendiri')} />
          <button className="btn ghost sm">{t('Add value', 'Tambah nilai')}</button>
        </form>
      </div>
      <ValuesMatrix values={values} edit={edit} />
      {current && detail && createPortal(
        <ValueEditor
          key={current.id} value={current} neighbours={values.filter(v => v.quadrant === current.quadrant)} note={family.notes[current.id] ?? ''}
          saveNote={note => change(`/family/values/${current.id}`, 'PATCH', { note })} move={move} remove={remove}
        />, detail)}
    </div>
  )
}

/** One value: why it matters, and buttons for everything dragging can do. */
function ValueEditor({ value, neighbours, note, saveNote, move, remove }: {
  value: PublicValue; neighbours: PublicValue[]; note: string
  saveNote(note: string): Promise<boolean>
  move(id: string, quadrant: Quadrant | null, before: string | null): void
  remove(id: string): void
}) {
  const { t } = useLang()
  const at = neighbours.findIndex(v => v.id === value.id), name = valueName(value, t)
  const places = [...QUADRANTS.map(q => ({ q, name: quadrantInfo(q, t).title })), { q: null, name: t('Not placed yet', 'Belum ditempatkan') }]
  return (
    <div className="vsel" role="group" aria-label={name}>
      <p className="cap">{t('Family value', 'Nilai keluarga')}</p>
      <h2>{name}</h2>
      <SavedField name={`value ${value.id}`} label={t('Why this matters to us', 'Mengapa ini penting bagi kami')} rows={3} value={note} save={saveNote} maxLength={240} placeholder={t('One short sentence', 'Satu kalimat singkat')} />
      <p className="cap">{t('Move to', 'Pindahkan ke')}</p>
      <div className="tagrow">{places.map(p => <button key={p.q ?? 'none'} className={`tag ${value.quadrant === p.q ? 'on' : ''}`} aria-pressed={value.quadrant === p.q} onClick={() => move(value.id, p.q, null)}>{p.name}</button>)}</div>
      <p className="cap">{t('Order', 'Urutan')}</p>
      <div className="tagrow">
        <button className="tag" disabled={at < 1} onClick={() => move(value.id, value.quadrant, neighbours[at - 1].id)}>{t('Earlier', 'Lebih awal')}</button>
        <button className="tag" disabled={at === neighbours.length - 1} onClick={() => move(value.id, value.quadrant, neighbours[at + 2]?.id ?? null)}>{t('Later', 'Lebih akhir')}</button>
      </div>
      <button className="link danger" onClick={() => remove(value.id)}>{t('Remove', 'Hapus')}</button>
    </div>
  )
}
