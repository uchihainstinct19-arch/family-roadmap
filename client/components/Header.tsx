import { Link, NavLink } from 'react-router'
import { familyName } from '../../shared/names.ts'
import type { Me } from '../../server/account.ts'
import type { T } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { Avatar } from './Avatar.tsx'
import { Bell } from './Bell.tsx'
import type { IconName } from './Icon.tsx'
import { useStartDialog } from './StartDialog.tsx'

/** The member menu. A later phase adds Settings. The phone's tab bar has no room for all of them. */
export const memberPages = (t: T): { to: string; label: string; icon: IconName; wide?: boolean }[] => [
  { to: '/', label: t('Timeline', 'Linimasa'), icon: 'route' },
  { to: '/missions', label: t('Missions', 'Misi'), icon: 'flag' },
  { to: '/family', label: t('Family', 'Keluarga'), icon: 'users' },
  { to: '/vision', label: t('Vision', 'Visi'), icon: 'eye', wide: true },
  { to: '/gallery', label: t('Gallery', 'Galeri'), icon: 'album' },
]

/** The menu of someone who writes missions without a family. */
const ownPages = (t: T): ReturnType<typeof memberPages> => [
  { to: '/', label: t('My missions', 'Misi saya'), icon: 'flag' },
  { to: '/gallery', label: t('Gallery', 'Galeri'), icon: 'album' },
]
export const pagesFor = (me: Me | null, t: T) => (me?.family ? memberPages(t) : me ? ownPages(t) : ownPages(t).slice(1))

/** The first telling word of the family name: "Santoso" from "The Santoso Family". */
const shortName = (name: string) => name.split(/\s+/).find(w => w && !/^(the|family|keluarga|fam)$/i.test(w))?.slice(0, 14)

export function Header() {
  const { t, lang } = useLang()
  const { me, loading, failed, chooseLanguage } = useMe()
  const start = useStartDialog()
  const family = me?.family
  const pages = pagesFor(me, t)

  return (
    <header className="top">
      <Link className="brand" to={me ? '/' : '/gallery'}>
        <span className="logo" aria-hidden="true"><i /></span>
        <span className="brand-t">
          <b>{(family && shortName(familyName(family.name, t))) || t('Family Roadmap', 'Peta Keluarga')}</b>
          <span>{family ? t('Family map', 'Peta keluarga') : t('Gallery', 'Galeri')}</span>
        </span>
      </Link>
      <nav className="nav" aria-label={t('Main', 'Utama')}>
        {pages.map(p => <NavLink key={p.to} to={p.to} end className={({ isActive }) => (isActive ? 'on' : '')}>{p.label}</NavLink>)}
      </nav>
      <div className="top-right">
        <div className="lang" role="group" aria-label={t('Language', 'Bahasa')}>
          <button aria-pressed={lang === 'en'} aria-label="English" onClick={() => chooseLanguage('en')}>EN</button>
          <button aria-pressed={lang === 'id'} aria-label="Bahasa Indonesia" onClick={() => chooseLanguage('id')}>ID</button>
        </div>
        {family && <Bell />}
        <div className="who">
          {family
            ? (['wife', 'husband'] as const).map(role => {
              const m = family.members[role]
              return <Avatar key={role} role={role} pending={!m} label={m?.name ?? roleLabel(role, t)} />
            })
            : !loading && !failed && (
              <button className="btn sm" onClick={() => start.open()}>
                <span className="long">{t('Let’s start yours', 'Ayo mulai milik Anda')}</span>
                <span className="short">{t('Start yours', 'Mulai')}</span>
              </button>
            )}
        </div>
      </div>
    </header>
  )
}
