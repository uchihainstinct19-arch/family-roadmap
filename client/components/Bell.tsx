import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { noticeLink, noticeText } from '../../shared/names.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { Icon } from './Icon.tsx'

/** What the partner did, newest first, with how many of them are new. */
export function Bell() {
  const { t, ago } = useLang()
  const { me, change } = useMe()
  const navigate = useNavigate()
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  /** Marked read, but still shown as new until the panel closes. */
  const [justRead, setJustRead] = useState<string[]>([])
  const notices = me?.notices ?? [], unread = notices.filter(n => !n.read)

  useEffect(() => {
    if (!open || !unread.length) return
    setJustRead(ids => [...ids, ...unread.map(n => n.id)])
    change('/me/notices/read', 'POST').catch(() => {})
  }, [open, me?.notices])

  const close = () => { setOpen(false); setJustRead([]) }
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); button.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key) }
  }, [open])

  return (
    <div className="bell" ref={box}>
      <button ref={button} className="bell-btn" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}
        aria-label={`${t('Notifications', 'Notifikasi')}${unread.length ? `, ${unread.length}` : ''}`}>
        <Icon name="bell" size={20} />{unread.length > 0 && <b aria-hidden="true">{unread.length}</b>}
      </button>
      {open && (
        <div className="bell-panel">
          <p className="cap">{t('Notifications for', 'Notifikasi untuk')} {me?.name}</p>
          {notices.length
            ? (
              <ul>
                {notices.map(n => (
                  <li key={n.id} className={!n.read || justRead.includes(n.id) ? 'new' : ''}>
                    <button onClick={() => { close(); navigate(noticeLink(n)) }}><span>{noticeText(n, t)}</span><time dateTime={n.at}>{ago(n.at)}</time></button>
                  </li>
                ))}
              </ul>
            )
            : <p className="quiet">{t('Nothing new. You are told here when your partner joins, submits or confirms.', 'Belum ada yang baru. Anda diberi tahu di sini saat pasangan bergabung, mengirim, atau menyetujui.')}</p>}
        </div>
      )}
    </div>
  )
}
