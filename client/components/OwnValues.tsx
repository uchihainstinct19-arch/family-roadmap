import { useState, type FormEvent } from 'react'
import { valueKey, valueName } from '../../shared/names.ts'
import type { PublicValue } from '../../shared/types.ts'
import { PRESET_VALUES } from '../../shared/vocabulary.ts'
import { ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { useToast } from './Toast.tsx'

/** The values of someone without a family: a plain list. Sorting them into squares is something a couple does together. */
export function OwnValues({ values }: { values: PublicValue[] }) {
  const { t } = useLang()
  const { change } = useMe()
  const toast = useToast()
  const [own, setOwn] = useState('')
  const failed = () => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))

  async function add(name: string): Promise<boolean> {
    try {
      await change('/own/values', 'POST', { name })
      return true
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ''
      if (code === 'duplicate') toast(`${name} ${t('is already one of your values', 'sudah ada dalam nilai Anda')}`)
      else if (code === 'full') toast(t('Thirty values is the most. Remove one to add another.', 'Paling banyak tiga puluh nilai. Hapus satu untuk menambah yang lain.'))
      else failed()
      return false
    }
  }
  async function addOwn(e: FormEvent) {
    e.preventDefault()
    const name = own.trim()
    if (name && await add(name)) setOwn(now => (now.trim() === name ? '' : now))
  }
  const taken = new Set(values.map(valueKey))
  return (
    <section aria-labelledby="own-values">
      <div className="sec-row"><h2 className="sec" id="own-values">{t('My values', 'Nilai saya')}</h2></div>
      <div className="tagrow own-values">
        {values.map(v => {
          const name = valueName(v, t)
          return <span key={v.id} className="tag on">{name}<button aria-label={t(`Remove ${name}`, `Hapus ${name}`)} onClick={() => { change(`/own/values/${v.id}`, 'DELETE').catch(failed) }}>×</button></span>
        })}
        {PRESET_VALUES.filter(p => !taken.has(p.key)).map(p => <button key={p.key} className="tag add" onClick={() => add(t(p.en, p.id))}>+ {t(p.en, p.id)}</button>)}
      </div>
      <form className="inline" onSubmit={addOwn}>
        <input value={own} onChange={e => setOwn(e.target.value)} maxLength={40} autoComplete="off"
          placeholder={t('Add your own value', 'Tambah nilai Anda sendiri')} aria-label={t('Add your own value', 'Tambah nilai Anda sendiri')} />
        <button className="btn ghost sm">{t('Add value', 'Tambah nilai')}</button>
      </form>
    </section>
  )
}
