import { NavLink } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { memberPages } from './Header.tsx'
import { Icon } from './Icon.tsx'

export function TabBar() {
  const { t } = useLang()
  return (
    <nav className="tabs" aria-label={t('Main, phone', 'Utama, ponsel')}>
      {memberPages(t).filter(p => !p.wide).map(p => (
        <NavLink key={p.to} to={p.to} end className={({ isActive }) => (isActive ? 'on' : '')}>
          <Icon name={p.icon} size={22} /><span>{p.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
