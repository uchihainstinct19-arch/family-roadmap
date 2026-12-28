import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { familyName } from '../../../shared/names.ts'
import type { FamilyName } from '../../../shared/types.ts'
import { roleLabel } from '../../../shared/vocabulary.ts'
import { useDesk } from '../../lib/desk.tsx'
import { sidebar } from '../../lib/kept.ts'
import { useLang } from '../../lib/lang.tsx'
import { hasLogin, useMe } from '../../lib/me.tsx'
import { places } from '../../lib/places.ts'
import { useScreen } from '../../lib/screen.ts'
import { useSignOut } from '../../lib/signout.ts'
import { Avatar } from '../Avatar.tsx'
import { Icon } from '../Icon.tsx'
import { LangSwitch } from '../LangSwitch.tsx'
import { Menu } from '../Menu.tsx'
import { useStartDialog } from '../StartDialog.tsx'
import { ThemeChoice } from '../ThemeMenu.tsx'

/** Every page in groups, and below them the language and whoever is signed in. On a phone it is a sheet. */
export function Sidebar({ sheet = false }: { sheet?: boolean }) {
  const { t } = useLang()
  const { me } = useMe(), family = me?.family ?? null
  const start = useStartDialog()
  const { write, busy } = useDesk()
  const slim = !sheet && sidebar.use() === 'slim', desktop = useScreen() === 'desktop'
  return (
    <div data-rail="" className="rail">
      <Link className="brand" to="/"><span className="logo" aria-hidden="true"><Icon name="route" /></span><b>{family ? shortName(family.name) ?? t('Our family', 'Keluarga kami') : t('Family Roadmap', 'Peta Keluarga')}</b></Link>
      {sheet && me && <button className="btn new-m" disabled={busy} onClick={write}><Icon name="plus" size={16} />{t('New mission', 'Misi baru')}</button>}
      <nav className="places" aria-label={sheet ? t('All pages', 'Semua halaman') : t('Main', 'Utama')}>
        {places(family, t).map(g => (
          <section key={g.name} aria-label={g.name}>
            <p className="cap">{g.name}</p>
            {g.items.map(p => (
              <NavLink key={p.to} to={p.to} end className="place" title={p.name}>
                <Icon name={p.icon} /><span>{p.name}</span>{p.locked && <><Icon name="lock" size={13} /><span className="sr">{t('locked', 'terkunci')}</span></>}
              </NavLink>
            ))}
          </section>
        ))}
      </nav>
      {!family && <button className="btn sm" onClick={() => start.open()}><Icon name="plus" size={16} /><span>{t('Let’s start yours', 'Ayo mulai milik Anda')}</span></button>}
      <div className="rail-foot">
        {sheet && <ThemeChoice />}
        <LangSwitch />
        {!sheet && desktop && (
          <button className="ic" aria-expanded={!slim} aria-label={t('Sidebar', 'Bilah sisi')} title={slim ? t('Expand sidebar', 'Lebarkan bilah sisi') : t('Collapse sidebar', 'Ciutkan bilah sisi')}
            onClick={() => sidebar.set(slim ? 'open' : 'slim')}><Icon name="side" /></button>
        )}
      </div>
      <ProfileMenu full />
    </div>
  )
}

/** Who is signed in, and what belongs to them alone. */
export function ProfileMenu({ full = false }: { full?: boolean }) {
  const { t } = useLang()
  const { me, config } = useMe(), signOut = useSignOut()
  if (!me) return null
  const { family } = me, home = family ? '/family' : '/', role = family && roleLabel(family.role, t)
  const face = family ? <Avatar role={family.role} label="" /> : <Icon name="users" />
  return (
    <Menu label={t('Your profile', 'Profil Anda')} className={full ? 'who' : 'ic round'} button={<>{face}{full && <span><b>{me.name}</b>{role && <small>{role}</small>}</span>}</>}>
      <p className="menu-head"><b>{me.name}</b><small>{me.email ?? role ?? t('Only in this browser', 'Hanya di peramban ini')}</small></p>
      {family && <Link className="menu-item" to="/family"><Icon name="sliders" size={16} />{t('Family settings', 'Pengaturan keluarga')}</Link>}
      {(!me.anonymous || hasLogin(config)) && <Link className="menu-item" to={`${home}#keep`}><Icon name="lock" size={16} />{me.anonymous ? t('Attach a login', 'Hubungkan login') : t('Your login', 'Login Anda')}</Link>}
      <Link className="menu-item" to="/faq#delete"><Icon name="ask" size={16} />{t('Delete my data', 'Hapus data saya')}</Link>
      {!me.anonymous && <button className="menu-item" onClick={signOut}><Icon name="out" size={16} />{t('Sign out', 'Keluar')}</button>}
    </Menu>
  )
}

/** The first telling word of a name they chose: "Santoso" from "The Santoso Family". */
const shortName = (name: FamilyName) => (name.auto ? null : name.text.split(/\s+/).find(w => w && !/^(the|family|keluarga|fam)$/i.test(w))?.slice(0, 18) ?? name.text.slice(0, 18))

/** On a phone the same waits behind a button. */
export function PhoneMenu() {
  const { t } = useLang()
  const { me } = useMe(), { pathname } = useLocation()
  const sheet = useRef<HTMLDialogElement>(null)
  const family = me?.family, name = family ? familyName(family.name, t) : t('Family Roadmap', 'Peta Keluarga')
  useEffect(() => { sheet.current!.close() }, [pathname])
  const close = () => sheet.current!.close()
  return <>
    <button className="ic" aria-label={t(`Menu of ${name}`, `Menu ${name}`)} onClick={() => sheet.current!.showModal()}><Icon name="menu" size={20} /></button>
    <dialog ref={sheet} className="menu-sheet" aria-label={name} onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('a, .btn')) close() }}>
      <button className="ic x" onClick={close} aria-label={t('Close', 'Tutup')}>×</button>
      <Sidebar sheet />
    </dialog>
  </>
}

/** The pages used most, along the bottom of a phone. */
export function TabBar() {
  const { t } = useLang(), { me } = useMe()
  const all = places(me?.family ?? null, t).flatMap(g => g.items), wanted = me?.family ? ['/', '/journey', '/missions', '/vision', '/family'] : ['/', '/gallery', '/faq']
  return (
    <nav className="tabs" aria-label={t('Main', 'Utama')}>
      {wanted.map(to => all.find(p => p.to === to)!).map(p => <NavLink key={p.to} to={p.to} end className="tab"><Icon name={p.icon} size={20} /><span>{p.name}</span></NavLink>)}
    </nav>
  )
}
