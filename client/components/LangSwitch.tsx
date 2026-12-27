import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'

export function LangSwitch() {
  const { t, lang } = useLang()
  const { chooseLanguage } = useMe()
  return (
    <div className="lang" role="group" aria-label={t('Language', 'Bahasa')}>
      <button aria-pressed={lang === 'en'} aria-label="English" onClick={() => chooseLanguage('en')}>EN</button>
      <button aria-pressed={lang === 'id'} aria-label="Bahasa Indonesia" onClick={() => chooseLanguage('id')}>ID</button>
    </div>
  )
}
