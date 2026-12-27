import { useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { Icon } from './Icon.tsx'

/** How much is new. Pressing it shows the news in the right panel. */
export function Bell() {
  const { t } = useLang()
  const { me } = useMe()
  const { selection, select, clear } = useDesk()
  const open = selection?.kind === 'news', unread = me?.notices.filter(n => !n.read).length ?? 0
  return (
    <button className="bell-btn" aria-expanded={open} onClick={() => (open ? clear() : select({ kind: 'news' }))}
      aria-label={`${t('Notifications', 'Notifikasi')}${unread ? `, ${unread}` : ''}`}>
      <Icon name="bell" size={20} />{unread > 0 && <b aria-hidden="true">{unread}</b>}
    </button>
  )
}
