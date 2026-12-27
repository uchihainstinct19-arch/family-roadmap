import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { comingUp, deskFamily, waitingFor } from '../../../shared/desk.ts'
import { noticeLink, noticeText } from '../../../shared/names.ts'
import type { MemberFamily } from '../../../shared/types.ts'
import { yearAndMonth } from '../../../shared/years.ts'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { nextStep } from '../../lib/next.ts'

/** What happened, what waits and what comes next, in the right panel. The news counts as read once it is opened. */
export function News({ family }: { family: MemberFamily }) {
  const { t, ago } = useLang()
  const { me, change } = useMe()
  const navigate = useNavigate()
  /** Marked read, but still shown as new until it is closed. */
  const [justRead, setJustRead] = useState<string[]>([])
  const notices = me?.notices ?? [], unread = notices.filter(n => !n.read)
  useEffect(() => {
    if (!unread.length) return
    setJustRead(ids => [...ids, ...unread.map(n => n.id)])
    change('/me/notices/read', 'POST').catch(() => {})
  }, [me?.notices])

  return (
    <div className="idle">
      <h2>{t('Notifications', 'Notifikasi')}</h2>
      <section>
        {notices.length
          ? (
            <ul className="news">
              {notices.map(n => (
                <li key={n.id} className={!n.read || justRead.includes(n.id) ? 'new' : ''}>
                  <button onClick={() => navigate(noticeLink(n))}><span>{noticeText(n, t)}</span><time dateTime={n.at}>{ago(n.at)}</time></button>
                </li>
              ))}
            </ul>
          )
          : <p className="quiet">{t('Nothing new. You are told here when your partner joins, submits or confirms.', 'Belum ada yang baru. Anda diberi tahu di sini saat pasangan bergabung, mengirim, atau menyetujui.')}</p>}
      </section>
      <Waiting family={family} />
      <ComingUp family={family} />
    </div>
  )
}

function Waiting({ family }: { family: MemberFamily }) {
  const { t } = useLang(), waiting = waitingFor(family)
  if (!waiting.length) return null
  return (
    <section>
      <h3 className="cap">{t('Waiting for you', 'Menunggu Anda')}</h3>
      <ul className="todo">{waiting.map(w => { const { to, title } = nextStep(w, family, t); return <li key={w}><i /><Link className="link" to={to}>{title}</Link></li> })}</ul>
    </section>
  )
}

export function ComingUp({ family }: { family: MemberFamily }) {
  const { t } = useLang(), next = comingUp(deskFamily(family).family, new Date().getFullYear())
  if (!next.length) return null
  return (
    <section>
      <h3 className="cap">{t('Coming up', 'Berikutnya')}</h3>
      <ul className="next-steps">{next.map(c => <li key={c.milestone.id}><span className="dur">{yearAndMonth(c.year, c.milestone.month, t)}</span><span>{c.milestone.title || c.mission.title || t('Untitled mission', 'Misi tanpa judul')}</span></li>)}</ul>
    </section>
  )
}
