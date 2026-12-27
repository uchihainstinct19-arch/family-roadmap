import { useEffect, useRef, useState, type FormEvent } from 'react'
import { valueKey, valueName } from '../../shared/names.ts'
import type { PublicValue, Quadrant } from '../../shared/types.ts'
import { PRESET_VALUES, QUADRANTS, quadrantInfo } from '../../shared/vocabulary.ts'
import { api, ApiError } from '../lib/api.ts'
import { useDrag } from '../lib/drag.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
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
  const [selected, setSelected] = useState<string | null>(null)
  const [own, setOwn] = useState('')
  const box = useDrag<HTMLDivElement>((id, zone, before) => move(id, zone === TRAY ? null : zone as Quadrant, before))

  const current = values.find(v => v.id === selected)
  const gone = t('That value is no longer here', 'Nilai itu sudah tidak ada')
  useEffect(() => {
    if (!selected || family.values.some(v => v.id === selected)) return
    setSelected(null)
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
      setSelected(id)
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
    setSelected(null)
    change(`/family/values/${id}`, 'DELETE').catch(failed)
  }

  const loose = values.filter(v => !v.quadrant)
  const taken = new Set(values.map(valueKey))
  const edit = { selected, onSelect: (id: string) => setSelected(id === selected ? null : id) }
  return (
    <div className="block" ref={box}>
      <header className="block-head">
        <h2>{t('Family values', 'Nilai keluarga')}</h2>
        <p className="kicker">{t('Importance × urgency', 'Kepentingan × kemendesakan')}</p>
      </header>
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
      <div className="value-editor">
        {current
          ? <ValueEditor key={current.id} value={current} neighbours={values.filter(v => v.quadrant === current.quadrant)} note={family.notes[current.id] ?? ''}
            saveNote={note => change(`/family/values/${current.id}`, 'PATCH', { note })} move={move} remove={remove} />
          : <p className="quiet">{t('Drag a value into the square where it belongs. Select one to say why it matters, move it, or remove it.', 'Seret nilai ke kotak yang sesuai. Pilih satu untuk menulis alasannya, memindahkan, atau menghapusnya.')}</p>}
      </div>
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
      <span className="vchip sel" aria-hidden="true">{name}</span>
      <SavedField name={`value ${value.id}`} label={t('Why this matters to us', 'Mengapa ini penting bagi kami')} value={note} save={saveNote} maxLength={240} placeholder={t('One short sentence', 'Satu kalimat singkat')} />
      <div className="vsel-move">
        <span className="cap">{t('Move to', 'Pindahkan ke')}</span>
        {places.map(p => <button key={p.q ?? 'none'} className={`tag ${value.quadrant === p.q ? 'on' : ''}`} aria-pressed={value.quadrant === p.q} onClick={() => move(value.id, p.q, null)}>{p.name}</button>)}
        <span className="cap">{t('Order', 'Urutan')}</span>
        <button className="tag" disabled={at < 1} onClick={() => move(value.id, value.quadrant, neighbours[at - 1].id)}>{t('Earlier', 'Lebih awal')}</button>
        <button className="tag" disabled={at === neighbours.length - 1} onClick={() => move(value.id, value.quadrant, neighbours[at + 2]?.id ?? null)}>{t('Later', 'Lebih akhir')}</button>
        <button className="link danger" onClick={() => remove(value.id)}>{t('Remove', 'Hapus')}</button>
      </div>
    </div>
  )
}
