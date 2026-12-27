import type { ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { MemberFamily, Role } from '../../../shared/types.ts'
import { roleLabel } from '../../../shared/vocabulary.ts'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { useScreen } from '../../lib/screen.ts'
import { Avatar } from '../Avatar.tsx'
import { Icon } from '../Icon.tsx'

const pageOf = (role: Role) => `/missions?of=${role}`

/** The quick way to each part of the desk. */
export function Dock({ family }: { family: MemberFamily | null }) {
  const { t } = useLang()
  const { me } = useMe()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const phone = useScreen() === 'phone'
  const item = (to: string, icon: ReactNode, label: string, { on = pathname === to, look = '', name = undefined as string | undefined } = {}) =>
    <Link key={to} to={to} className={`dock-tile ${look}`} aria-current={on ? 'page' : undefined} aria-label={name}><span className="dock-ic">{icon}</span><span>{label}</span></Link>
  const gallery = item('/gallery', <Icon name="album" size={20} />, t('Gallery', 'Galeri'))
  if (!family) return me && <nav className="dock" aria-label={t('Main', 'Utama')}>{item('/', <Icon name="flag" size={20} />, t('My missions', 'Misi saya'))}{gallery}</nav>

  const of = params.get('of') ?? family.role
  const missionsOf = (role: Role) => {
    const who = family.members[role]?.name ?? roleLabel(role, t)
    return item(pageOf(role), <Avatar role={role} label="" />, who, { on: pathname === '/missions' && of === role, look: family.members[role] ? '' : 'pending', name: t(`Missions of ${who}`, `Misi ${who}`) })
  }
  return (
    <nav className="dock" aria-label={t('Main', 'Utama')}>
      {item('/', <Icon name="route" size={20} />, t('Journey', 'Perjalanan'))}
      {item('/vision', <Icon name="eye" size={20} />, t('Vision', 'Visi'), { look: 'gold' })}
      {item('/values', <Icon name="grid" size={20} />, t('Values', 'Nilai'))}
      {phone ? item('/missions', <Icon name="flag" size={20} />, t('Missions', 'Misi')) : [missionsOf('wife'), missionsOf('husband')]}
      {item('/family', <Icon name="users" size={20} />, t('Family', 'Keluarga'))}
      {!phone && gallery}
    </nav>
  )
}
