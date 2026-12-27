import { Link } from 'react-router'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useMe } from '../lib/me.tsx'

/** A name-only account lives in one browser. Said on every page until a login is attached. */
export function KeepBanner() {
  const { t } = useLang()
  const { me, config } = useMe()
  if (!me?.anonymous || (!me.family && !me.own.missions.length && !me.own.values.length)) return null
  const family = Boolean(me.family)
  return (
    <section className="sample-bar" aria-label={family ? t('Keep your roadmap', 'Simpan peta jalan Anda') : t('Keep your missions', 'Simpan misi Anda')}>
      <span>{family
        ? t('Only this browser can open your family. If its data is cleared, your roadmap is lost.', 'Hanya peramban ini yang bisa membuka keluarga Anda. Jika datanya dihapus, peta jalan Anda hilang.')
        : t('Only this browser can open your missions. If its data is cleared, they are lost.', 'Hanya peramban ini yang bisa membuka misi Anda. Jika datanya dihapus, misi Anda hilang.')}</span>
      {hasLogin(config) && <Link className="link" to={family ? '/family#keep' : '/#keep'}>{family ? t('Keep your roadmap', 'Simpan peta jalan Anda') : t('Keep your missions', 'Simpan misi Anda')}</Link>}
    </section>
  )
}
