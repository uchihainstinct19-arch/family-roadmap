import { NavLink } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { pagesFor } from './Header.tsx'
import { Icon } from './Icon.tsx'

export function TabBar() {
  const { t } = useLang()
  const { me } = useMe()
  return (
    <nav className="tabs" aria-label={t('Main, phone', 'Utama, ponsel')}>
      {pagesFor(me, t).filter(p => !p.wide).map(p => (
        <NavLink key={p.to} to={p.to} end className={({ isActive }) => (isActive ? 'on' : '')}>
          <Icon name={p.icon} size={22} /><span>{p.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
