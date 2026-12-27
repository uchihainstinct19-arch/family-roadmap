import { useState } from 'react'
import { alignment, type AlignmentFacts } from '../../shared/alignment.ts'
import type { WrittenMission } from '../../shared/types.ts'
import { categoryName, FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { FlagMark, Pips } from './marks.tsx'
import { useToast } from './Toast.tsx'

/** Starting, opening and deleting missions, with a family or without. */
export function useWriting() {
  const { t } = useLang()
  const { change, sync } = useMe()
  const toast = useToast()
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const failed = () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))

  async function write() {
    if (busy) return
    setBusy(true)
    try {
      const { id } = await api<{ id: string }>('/missions', 'POST')
      if (await sync()) setOpen(id)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'full') toast(t('A hundred missions is the most. Delete one to write another.', 'Paling banyak seratus misi. Hapus satu untuk menulis yang lain.'))
      else failed()
    }
    setBusy(false)
  }
  async function remove(id: string) {
    setOpen(null)
    try {
      await change(`/missions/${id}`, 'DELETE')
      toast(t('Mission deleted', 'Misi dihapus'))
    } catch {
      toast(t('It was not deleted. Try again.', 'Belum terhapus. Coba lagi.'))
    }
  }

  return { open, setOpen, busy, setBusy, write, remove, failed }
}

export function EmptyList({ busy, write }: { busy: boolean; write(): void }) {
  const { t } = useLang()
  return (
    <div className="empty">
      <p>{t('No missions yet.', 'Belum ada misi.')}</p>
      <p className="quiet">{t('Start with the one thing that must happen for your family, then add what you hope for.', 'Mulai dari satu hal yang harus terjadi bagi keluarga Anda, lalu tambahkan harapan Anda.')}</p>
      <button className="btn sm" disabled={busy} onClick={write}>{t('Write your first mission', 'Tulis misi pertama Anda')}</button>
    </div>
  )
}

export function MissionList({ missions, facts, onOpen }: { missions: WrittenMission[]; facts: AlignmentFacts; onOpen(id: string): void }) {
  const { t } = useLang()
  return (
    <ul className="mlist">
      {missions.map(m => (
        <li key={m.id} className="mrow">
          <button className="mrow-main" onClick={() => onOpen(m.id)}>
            <span className="mrow-title">{m.title || t('Untitled mission', 'Misi tanpa judul')}</span>
            <span className="mrow-meta"><FlagMark flag={m.flag} /><span>{categoryName(m.category, t)}</span><span className="dur">{duration(m.years, t)}</span></span>
          </button>
          <Pips alignment={alignment(m, facts)} />
        </li>
      ))}
    </ul>
  )
}

export function FlagTable() {
  const { t } = useLang()
  return (
    <div className="col panel">
      <h2 className="sec">{t('Three ways to flag a mission', 'Tiga cara menandai misi')}</h2>
      <table className="cls-table">
        <thead><tr><th>{t('Flag', 'Tanda')}</th><th>{t('Meaning', 'Arti')}</th><th>{t('Example', 'Contoh')}</th></tr></thead>
        <tbody>
          {FLAGS.map(f => {
            const { meaning, question, example } = flagInfo(f, t)
            return <tr key={f}><td><FlagMark flag={f} /></td><td><b>{meaning}</b><br /><span className="quiet">{question}</span></td><td>{example}</td></tr>
          })}
        </tbody>
      </table>
      <p className="quiet">{t('A mission has one flag, and a value from 0 to 10 for each of the three. You can adjust the values at any time as your thinking changes.', 'Satu misi punya satu tanda, dan nilai 0 sampai 10 untuk ketiganya. Nilai bisa diubah kapan saja.')}</p>
    </div>
  )
}
