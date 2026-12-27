import { Link } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useMe } from '../lib/me.tsx'

/** A name-only account lives in one browser. Said on every page until a login is attached. */
export function KeepBanner() {
  const { t } = useLang()
  const { me, config } = useMe()
  if (!me?.anonymous || !me.family) return null
  return (
    <section className="sample-bar" aria-label={t('Keep your roadmap', 'Simpan peta jalan Anda')}>
      <span>{t('Only this browser can open your family. If its data is cleared, your roadmap is lost.', 'Hanya peramban ini yang bisa membuka keluarga Anda. Jika datanya dihapus, peta jalan Anda hilang.')}</span>
      {hasLogin(config) && <Link className="link" to="/family#keep">{t('Keep your roadmap', 'Simpan peta jalan Anda')}</Link>}
    </section>
  )
}
