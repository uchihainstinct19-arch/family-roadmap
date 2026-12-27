import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { comingUp, deskFamily, waitingFor } from '../../../shared/desk.ts'
import { noticeLink, noticeText } from '../../../shared/names.ts'
import type { StepId } from '../../../shared/steps.ts'
import type { MemberFamily, T } from '../../../shared/types.ts'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'

const todo = (what: 'invite' | StepId, t: T): [to: string, text: string] | null => ({
  invite: ['/family', t('Invite your partner', 'Undang pasangan Anda')],
  family: ['/values', t('Choose what your family values', 'Pilih nilai yang dijunjung keluarga Anda')],
  vision: ['/vision', t('Write your vision, or skip it for now', 'Tulis visi Anda, atau lewati dulu')],
  missions: ['/missions', t('Write your missions and submit them', 'Tulis misi Anda lalu kirim')],
} as Partial<Record<typeof what, [string, string]>>)[what] ?? null

/** What lies in the right panel while nothing is selected. The news counts as read once someone asks for it. */
export function IdlePanel({ family, asked }: { family: MemberFamily; asked: boolean }) {
  const { t, ago } = useLang()
  const { me, change } = useMe()
  const navigate = useNavigate()
  /** Marked read, but still shown as new until it is closed. */
  const [justRead, setJustRead] = useState<string[]>([])
  const notices = me?.notices ?? [], unread = notices.filter(n => !n.read)
  const read = () => {
    if (!unread.length) return
    setJustRead(ids => [...ids, ...unread.map(n => n.id)])
    change('/me/notices/read', 'POST').catch(() => {})
  }
  useEffect(() => { if (asked) read(); else setJustRead([]) }, [asked, me?.notices])

  const waiting = waitingFor(family).flatMap(w => { const line = todo(w, t); return line ? [line] : [] })
  const next = comingUp(deskFamily(family).family, new Date().getFullYear())
  return (
    <div className="idle">
      <h2>{t('Today at home', 'Hari ini di rumah')}</h2>
      <section>
        <h3 className="cap">{t('News', 'Kabar')}</h3>
        {notices.length
          ? (
            <ul className="news">
              {notices.map(n => (
                <li key={n.id} className={!n.read || justRead.includes(n.id) ? 'new' : ''}>
                  <button onClick={() => { read(); navigate(noticeLink(n)) }}><span>{noticeText(n, t)}</span><time dateTime={n.at}>{ago(n.at)}</time></button>
                </li>
              ))}
            </ul>
          )
          : <p className="quiet">{t('Nothing new. You are told here when your partner joins, submits or confirms.', 'Belum ada yang baru. Anda diberi tahu di sini saat pasangan bergabung, mengirim, atau menyetujui.')}</p>}
      </section>
      {waiting.length > 0 && (
        <section>
          <h3 className="cap">{t('Waiting for you', 'Menunggu Anda')}</h3>
          <ul className="todo">{waiting.map(([to, text]) => <li key={to}><i /><Link className="link" to={to}>{text}</Link></li>)}</ul>
        </section>
      )}
      {next.length > 0 && (
        <section>
          <h3 className="cap">{t('Coming up', 'Berikutnya')}</h3>
          <ul className="next-steps">{next.map(c => <li key={c.milestone.id}><span className="dur">{c.year}</span><span>{c.milestone.title || c.mission.title || t('Untitled mission', 'Misi tanpa judul')}</span></li>)}</ul>
        </section>
      )}
    </div>
  )
}
