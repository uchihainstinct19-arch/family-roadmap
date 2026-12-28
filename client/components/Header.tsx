import { Link, NavLink } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { LangSwitch } from './LangSwitch.tsx'
import { Icon } from './Icon.tsx'
import { useStartDialog } from './StartDialog.tsx'
import { ThemeMenu } from './ThemeMenu.tsx'

/** The bar above the pages of a visitor. Whoever is signed in has the desk instead. */
export function Header() {
  const { t } = useLang()
  const { loading, failed } = useMe()
  const start = useStartDialog()
  return (
    <header className="top">
      <Link className="brand" to="/gallery"><span className="logo" aria-hidden="true"><Icon name="route" /></span><b>{t('Family Roadmap', 'Peta Keluarga')}</b></Link>
      <nav className="nav" aria-label={t('Main', 'Utama')}><NavLink to="/gallery" end>{t('Gallery', 'Galeri')}</NavLink><NavLink to="/faq">{t('Questions', 'Tanya jawab')}</NavLink></nav>
      <div className="top-right">
        <ThemeMenu />
        <LangSwitch />
        {!loading && !failed && (
          <button className="btn sm" onClick={() => start.open()}>
            <span className="long">{t('Let’s start yours', 'Ayo mulai milik Anda')}</span>
            <span className="short">{t('Start yours', 'Mulai')}</span>
          </button>
        )}
      </div>
    </header>
  )
}
