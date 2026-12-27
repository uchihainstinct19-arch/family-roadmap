import type { Role, WrittenMission } from '../../shared/types.ts'
import { FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { FlagMark } from './marks.tsx'
import { MissionCard } from './MissionCard.tsx'

export function EmptyList() {
  const { t } = useLang(), { write, busy } = useDesk()
  return (
    <div className="empty">
      <p>{t('No missions yet.', 'Belum ada misi.')}</p>
      <p className="quiet">{t('Start with the one thing that must happen for your family, then add what you hope for.', 'Mulai dari satu hal yang harus terjadi bagi keluarga Anda, lalu tambahkan harapan Anda.')}</p>
      <button className="btn sm" disabled={busy} onClick={write}>{t('Write your first mission', 'Tulis misi pertama Anda')}</button>
    </div>
  )
}

export function MissionList({ missions, by }: { missions: WrittenMission[]; by?: Role }) {
  return <ul className="mcards">{missions.map(m => <li key={m.id}><MissionCard mission={m} by={by} /></li>)}</ul>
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
