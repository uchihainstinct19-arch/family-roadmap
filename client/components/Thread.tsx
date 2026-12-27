import { useState, type Dispatch, type FormEvent } from 'react'
import type { Note } from '../../shared/types.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { useToast } from './Toast.tsx'

/** Notes the two of them write to each other. `draft` is the one being written. */
export function Thread({ notes, draft: [text, setText], add }: { notes: Note[]; draft: [string, Dispatch<string>]; add(text: string): Promise<unknown> }) {
  const { t, ago } = useLang()
  const { me } = useMe()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    await add(text).then(() => setText(''), () => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.')))
    setBusy(false)
  }
  return (
    <div className="thread">
      {notes.length
        ? notes.map(n => <p key={n.id} className="note"><span className={`by by-${n.by}`}><i />{n.name}</span><span>{n.text}</span><time dateTime={n.at}>{ago(n.at)}</time></p>)
        : <p className="quiet">{t('No notes yet.', 'Belum ada catatan.')}</p>}
      <form className="inline" onSubmit={send}>
        <input value={text} onChange={e => setText(e.target.value)} maxLength={600} autoComplete="off" aria-label={t('Add a note', 'Tambah catatan')}
          placeholder={`${t('Add a note as', 'Tulis catatan sebagai')} ${me?.name}`} />
        <button className="btn ghost sm">{t('Add note', 'Tambah')}</button>
      </form>
    </div>
  )
}
