import { Link } from 'react-router'
import { PageHead } from '../components/PageHead.tsx'
import { useLang } from '../lib/lang.tsx'

export function NotFound() {
  const { t } = useLang()
  return (
    <section className="page">
      <PageHead title={t('There is nothing here', 'Tidak ada apa-apa di sini')}>
        {t('The address may be wrong, or the family may have hidden its roadmap.', 'Alamatnya mungkin salah, atau keluarga ini menyembunyikan peta jalannya.')}
      </PageHead>
      <footer className="page-foot"><Link className="btn" to="/gallery">{t('See the family gallery', 'Lihat galeri keluarga')}</Link></footer>
    </section>
  )
}
