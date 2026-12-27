import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { exampleFamilies } from '../../shared/examples.ts'
import { familyName } from '../../shared/names.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { LoadState } from '../components/LoadState.tsx'
import { FamilyMap } from '../components/FamilyMap.tsx'
import { useLang } from '../lib/lang.tsx'
import { useLoad } from '../lib/load.ts'
import { useMe } from '../lib/me.tsx'
import { NotFound } from './NotFound.tsx'

/** Any listed family, or an example, to look at but not change. */
export function FamilyPage() {
  const { t } = useLang()
  const { config } = useMe()
  const id = useParams().id!
  const example = useMemo(() => (config.showExamples ? exampleFamilies(t).find(f => f.id === id) : undefined), [id, t, config])
  const { state, load } = useLoad<PublicFamily>(example ? null : `/families/${encodeURIComponent(id)}`)

  const family = example ?? state
  if (family === 'missing') return <NotFound />
  if (typeof family === 'string') return <LoadState state={family} retry={load} />
  return (
    <>
      <div className="sample-bar">
        <Link className="link" to="/gallery">← {t('Back to the gallery', 'Kembali ke galeri')}</Link>
        <span><b>{familyName(family.name, t)}</b> · {family.example ? t('example family, shown read-only', 'keluarga contoh, hanya untuk dilihat') : t('shown read-only', 'hanya untuk dilihat')}</span>
      </div>
      <FamilyMap family={family} />
    </>
  )
}
