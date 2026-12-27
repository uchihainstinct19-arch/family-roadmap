import type { ReactNode } from 'react'
import { useLang } from '../lib/lang.tsx'
import { useSaved, type SaveState } from '../lib/save.ts'

/** Whether what was typed has arrived. Read aloud, so it stays in the page while empty. */
export function SaveNote({ state, refused }: { state: SaveState; refused?: string }) {
  const { t } = useLang()
  return (
    <small className={`save-note ${state}`} role="status">
      {state === 'saved' && t('Saved', 'Tersimpan')}
      {state === 'failed' && t('Not saved yet. Trying again.', 'Belum tersimpan. Sedang dicoba lagi.')}
      {state === 'refused' && (refused ?? t('This cannot be saved as it is.', 'Ini tidak bisa disimpan seperti ini.'))}
    </small>
  )
}

type Props = {
  /** Tells this field apart from the family's others. */
  name: string
  label: ReactNode; value: string
  /** Gives false when it was saved but the newest value could not be read back. */
  save(text: string): Promise<boolean>
  maxLength?: number; placeholder?: string; rows?: number; className?: string; inputClass?: string
  /** What to say when the server does not take it. */
  refused?: string
  year?: { min: number; max: number }
}
export function SavedField({ name, label, value, save, maxLength, placeholder, rows, className = '', inputClass, refused, year }: Props) {
  const f = useSaved(name, value, save)
  const shared = {
    className: inputClass, value: f.text, maxLength, placeholder, autoComplete: 'off', onFocus: f.onFocus, onBlur: f.onBlur,
    onChange: (e: { target: { value: string } }) => f.onChange(e.target.value),
  }
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} {...(year && { type: 'number', inputMode: 'numeric', ...year })} />}
      <SaveNote state={f.state} refused={refused} />
    </label>
  )
}
