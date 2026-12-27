import { useLocation } from 'react-router'
import { useDesk } from '../../lib/desk.tsx'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { places } from '../../lib/places.ts'
import { useScreen } from '../../lib/screen.ts'
import { Bell } from '../Bell.tsx'
import { Icon } from '../Icon.tsx'
import { ThemeMenu } from '../ThemeMenu.tsx'
import { PhoneMenu, ProfileMenu } from './Sidebar.tsx'
import { ViewAs } from './ViewAs.tsx'

/** Pages where it matters whose missions stand out. */
const VIEWED = ['/', '/journey', '/vision', '/missions', '/review', '/plan']

/** Where one is, and what can be done from anywhere. */
export function TopBar() {
  const { t } = useLang(), { me } = useMe(), { pathname } = useLocation(), { write, busy } = useDesk()
  const phone = useScreen() === 'phone', family = me?.family ?? null, visiting = pathname.startsWith('/f/')
  const group = places(family, t).find(g => g.items.some(p => p.to === (visiting ? '/gallery' : pathname))), page = group?.items.find(p => p.to === (visiting ? '/gallery' : pathname))
  return (
    <header className="topbar">
      {phone && <PhoneMenu />}
      <p className="crumbs">{page ? <>{!phone && <span>{group!.name}</span>}<b>{page.name}</b></> : <b>{t('Family Roadmap', 'Peta Keluarga')}</b>}</p>
      <div className="topbar-do">
        {family && VIEWED.includes(pathname) && <ViewAs />}
        {!visiting && <button className="btn sm new" disabled={busy} onClick={write}><Icon name="plus" size={16} /><span>{t('New mission', 'Misi baru')}</span></button>}
        {!phone && <ThemeMenu />}
        {family && <Bell />}
        {!phone && <ProfileMenu />}
      </div>
    </header>
  )
}
