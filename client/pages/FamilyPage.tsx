import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { exampleFamilies } from '../../shared/examples.ts'
import { familyName } from '../../shared/names.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { SectionHead } from '../components/SectionHead.tsx'
import { Timeline } from '../components/Timeline.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { NotFound } from './NotFound.tsx'

/** Any listed family, or an example, to look at but not change. */
export function FamilyPage() {
  const { t } = useLang()
  const { config } = useMe()
  const id = useParams().id!
  const example = useMemo(() => (config.showExamples ? exampleFamilies(t).find(f => f.id === id) : undefined), [id, t, config])
  const [loaded, setLoaded] = useState<PublicFamily | 'missing' | 'failed' | null>(null)
  const load = () => {
    setLoaded(null)
    api<PublicFamily>(`/families/${encodeURIComponent(id)}`).then(setLoaded, e => setLoaded(e instanceof ApiError && e.status === 404 ? 'missing' : 'failed'))
  }
  useEffect(() => { if (!example) load() }, [id, !example])

  const family = example ?? loaded
  if (family === null) return <p className="page quiet" role="status">{t('Loading the roadmap…', 'Memuat peta jalan…')}</p>
  if (family === 'missing') return <NotFound />
  if (family === 'failed') return (
    <section className="page">
      <div className="empty" role="alert">
        <p>{t('The roadmap could not be loaded. Check your connection.', 'Peta jalan tidak bisa dimuat. Periksa koneksi Anda.')}</p>
        <button className="btn ghost sm" onClick={load}>{t('Try again', 'Coba lagi')}</button>
      </div>
    </section>
  )
  return (
    <>
      <div className="sample-bar">
        <Link className="link" to="/gallery">← {t('Back to the gallery', 'Kembali ke galeri')}</Link>
        <span><b>{familyName(family.name, t)}</b> · {family.example ? t('example family, shown read-only', 'keluarga contoh, hanya untuk dilihat') : t('shown read-only', 'hanya untuk dilihat')}</span>
      </div>
      <section className="tl-page">
        <section className="sect">
          <Timeline key={family.id} family={family} head={controls => <SectionHead number="01" title={t('Journey', 'Perjalanan')} kicker={t('Years × milestones', 'Tahun × milestone')}>{controls}</SectionHead>} />
        </section>
      </section>
    </>
  )
}
