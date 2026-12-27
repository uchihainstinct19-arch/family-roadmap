import { roleLabel } from '../../../shared/vocabulary.ts'
import { view } from '../../lib/kept.ts'
import { useLang } from '../../lib/lang.tsx'
import { Avatar } from '../Avatar.tsx'
import { Icon } from '../Icon.tsx'
import { Choice, Menu } from '../Menu.tsx'

/** Whose missions stand out on this page. */
export function ViewAs() {
  const { t } = useLang(), now = view.use()
  const face = (v: typeof now) => (v === 'both' ? <Icon name="users" /> : <Avatar role={v} label="" />)
  return (
    <Menu label={`${t('View as', 'Lihat sebagai')}: ${roleLabel(now, t)}`} className={`key sm view-as ${now === 'both' ? '' : 'set'}`}
      button={<>{face(now)}<span className="long">{t('View as', 'Lihat sebagai')}: <b>{roleLabel(now, t)}</b></span><Icon name="down" size={14} /></>}>
      <p className="cap">{t('View as', 'Lihat sebagai')}</p>
      {(['wife', 'husband', 'both'] as const).map(v => <Choice key={v} on={now === v} choose={() => view.set(v)}>{face(v)}{roleLabel(v, t)}</Choice>)}
      <p className="quiet">{t('Their missions stand out and come first. What each of you can edit stays the same.', 'Misinya ditonjolkan dan tampil lebih dulu. Hak mengubah tetap sama.')}</p>
    </Menu>
  )
}
