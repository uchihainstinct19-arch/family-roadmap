import { useEffect, useRef, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { familyName, horizonYear, otherRole } from '../../../shared/names.ts'
import type { FamilyName, MemberFamily } from '../../../shared/types.ts'
import { roleLabel } from '../../../shared/vocabulary.ts'
import { useDesk } from '../../lib/desk.tsx'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { Avatar } from '../Avatar.tsx'
import { Bell } from '../Bell.tsx'
import { Icon } from '../Icon.tsx'
import { LangSwitch } from '../LangSwitch.tsx'
import { useStartDialog } from '../StartDialog.tsx'

/** Small drawings, one for each place on the desk. */
const PICTURES = {
  journey: <><rect width="170" height="62" fill="#EADBC0"/><path d="M-5 52C40 20 70 60 105 32S150 20 180 8" fill="none" stroke="#fff" strokeWidth="9"/><path d="M-5 52C40 20 70 60 105 32S150 20 180 8" fill="none" stroke="#8A7B63" strokeWidth="3"/><circle cx="38" cy="36" r="7" fill="#F8F4EB"/><circle cx="104" cy="33" r="7" fill="#F8F4EB"/><circle cx="152" cy="16" r="10" fill="#E9CC7E"/></>,
  vision: <><rect width="170" height="62" fill="#EBD6B4"/><circle cx="88" cy="40" r="19" fill="#F5E3A9"/><path d="M0 48L45 22 78 46 112 26 170 52V62H0z" fill="#CDB993"/><path d="M0 56L60 40 110 56 170 44V62H0z" fill="#A89674"/></>,
  values: <><rect width="170" height="62" fill="#E9DFCE"/><rect x="22" y="14" width="34" height="34" rx="9" fill="#E7B69A"/><rect x="50" y="22" width="34" height="34" rx="9" fill="#D9C9AF"/><rect x="84" y="10" width="34" height="34" rx="9" fill="#F8F4EB"/><rect x="114" y="20" width="34" height="34" rx="9" fill="#B9A582"/></>,
  missions: <><rect width="170" height="62" fill="#EFE3CF"/><rect x="28" y="12" width="36" height="44" rx="7" fill="#B9C7A8" transform="rotate(-6 46 34)"/><rect x="66" y="10" width="36" height="44" rx="7" fill="#C9B2D8"/><rect x="106" y="13" width="36" height="44" rx="7" fill="#C98E75" transform="rotate(6 124 35)"/></>,
}

function Tile({ to, picture, name, children }: { to: string; picture: keyof typeof PICTURES; name: string; children: ReactNode }) {
  return (
    <NavLink to={to} end className="sec-tile">
      <span className="th" aria-hidden="true"><svg viewBox="0 0 170 62" preserveAspectRatio="xMidYMid slice">{PICTURES[picture]}</svg></span>
      <b>{name}</b><small>{children}</small>
    </NavLink>
  )
}

/** The family and how things stand in each part of its desk. */
export function RailContents() {
  const { t } = useLang()
  const { me } = useMe()
  const start = useStartDialog()
  const { write, busy } = useDesk()
  const family = me?.family
  return (
    <div data-rail="" className="rail-in">
      {family ? <FamilyTiles family={family} /> : <>
        <Link className="brand" to="/"><span className="logo" aria-hidden="true" /><b>{t('Family Roadmap', 'Peta Keluarga')}</b></Link>
        <Tile to="/" picture="missions" name={t('My missions', 'Misi saya')}>{t(`${me?.own.missions.length} written`, `${me?.own.missions.length} ditulis`)}</Tile>
        <button className="btn sm" onClick={() => start.open()}>{t('Let’s start yours', 'Ayo mulai milik Anda')}</button>
      </>}
      <NavLink className="key sm only-sheet" to="/gallery"><Icon name="album" /><span>{t('Gallery', 'Galeri')}</span></NavLink>
      {me && <button className="key new-m" disabled={busy} onClick={write}><b aria-hidden="true">+</b><span>{t('New mission', 'Misi baru')}</span></button>}
      <div className="rail-foot">
        {family && <NavLink className="key sm" to="/family" end><Icon name="users" /><span>{t('Family', 'Keluarga')}</span></NavLink>}
        <LangSwitch />
      </div>
    </div>
  )
}

function FamilyTiles({ family }: { family: MemberFamily }) {
  const { t } = useLang()
  const { wife, husband } = family.members, { mine, partner } = family.written, { agreed, statement } = family.visionDraft
  const theirName = family.members[otherRole(family.role)]?.name
  const ahead = Math.max(0, horizonYear(family) - Math.max(new Date().getFullYear(), family.startingYear))
  return <>
    <div className="fam">
      <span className="fam-duo">{(['wife', 'husband'] as const).map(r => <Avatar key={r} role={r} pending={!family.members[r]} label={family.members[r]?.name ?? roleLabel(r, t)} />)}</span>
      <span className="fam-name"><b>{shortName(family.name)}</b>{!family.name.auto && <small>{[wife, husband].flatMap(m => m?.name ?? []).join(' & ')}</small>}</span>
      <span className="fam-bell"><Bell /></span>
    </div>
    <nav className="tiles-nav" aria-label={t('Our family', 'Keluarga kami')}>
      <Tile to="/" picture="journey" name={t('Journey', 'Perjalanan')}>{t(`${ahead} years ahead`, `${ahead} tahun ke depan`)}</Tile>
      <Tile to="/vision" picture="vision" name={t('Vision', 'Visi')}>
        {agreed.wife && agreed.husband ? t('Both agree', 'Keduanya setuju') : statement.trim() ? t('Being refined', 'Sedang disempurnakan') : t('Not written yet', 'Belum ditulis')}
      </Tile>
      <Tile to="/values" picture="values" name={t('Values', 'Nilai')}>{t(`${family.values.length} value${family.values.length === 1 ? '' : 's'}`, `${family.values.length} nilai`)}</Tile>
      <Tile to="/missions" picture="missions" name={t('Missions', 'Misi')}>
        {t(`${mine.length} yours`, `${mine.length} milik Anda`)}{partner && ` · ${t(`${partner.length} ${theirName}’s`, `${partner.length} milik ${theirName}`)}`}
      </Tile>
    </nav>
  </>
}

/** Both names, or the first telling word of a name they chose: "Santoso" from "The Santoso Family". */
const shortName = (name: FamilyName) => (name.auto ? name.names.join(' & ') : name.text.split(/\s+/).find(w => w && !/^(the|family|keluarga|fam)$/i.test(w))?.slice(0, 14) ?? name.text.slice(0, 14))

/** On a phone a slim bar takes the place of the left panel, which waits behind the family's name. */
export function PhoneBar() {
  const { t } = useLang()
  const { me } = useMe()
  const { pathname } = useLocation()
  const sheet = useRef<HTMLDialogElement>(null)
  const family = me?.family, name = family ? familyName(family.name, t) : t('Family Roadmap', 'Peta Keluarga')
  useEffect(() => { sheet.current!.close() }, [pathname])
  const close = () => sheet.current!.close()
  return (
    <header className="phone-bar slab">
      <button className="fam-open" aria-label={t(`Menu of ${name}`, `Menu ${name}`)} onClick={() => sheet.current!.showModal()}>
        {family ? <span className="fam-duo">{(['wife', 'husband'] as const).map(r => <Avatar key={r} role={r} pending={!family.members[r]} label="" />)}</span> : <span className="logo" />}
        <b>{family ? shortName(family.name) : name}</b><Icon name="down" size={16} />
      </button>
      {family && <Bell />}
      <dialog ref={sheet} className="menu-sheet" aria-label={name} onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('a, .btn, .new-m')) close() }}>
        <button className="ic x" onClick={close} aria-label={t('Close', 'Tutup')}>×</button>
        <RailContents />
      </dialog>
    </header>
  )
}
