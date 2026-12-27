import { useLang } from '../lib/lang.tsx'
import { theme } from '../lib/kept.ts'
import { Icon } from './Icon.tsx'
import { Choice, Menu } from './Menu.tsx'

function useThemes() {
  const { t } = useLang()
  return [['light', 'sun', t('Light', 'Terang')], ['dark', 'moon', t('Dark', 'Gelap')], ['system', 'screen', t('System', 'Sistem')]] as const
}

export function ThemeMenu() {
  const { t } = useLang(), now = theme.use(), all = useThemes(), [, icon, name] = all.find(([v]) => v === now)!
  return (
    <Menu label={`${t('Theme', 'Tema')}: ${name}`} className="ic" button={<Icon name={icon} />}>
      {all.map(([v, icon, name]) => <Choice key={v} on={now === v} choose={() => theme.set(v)}><Icon name={icon} size={16} />{name}</Choice>)}
    </Menu>
  )
}

/** The same choice laid open, where there is room. */
export function ThemeChoice() {
  const { t } = useLang(), now = theme.use()
  return (
    <div className="seg" role="group" aria-label={t('Theme', 'Tema')}>
      {useThemes().map(([v, icon, name]) => <button key={v} aria-pressed={now === v} onClick={() => theme.set(v)}><Icon name={icon} size={15} />{name}</button>)}
    </div>
  )
}
