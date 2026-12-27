import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { exampleFamilies } from '../../shared/examples.ts'
import { familyName } from '../../shared/names.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { FavoriteButton } from '../components/FavoriteButton.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { FamilyMap } from '../components/FamilyMap.tsx'
import { useStartDialog } from '../components/StartDialog.tsx'
import { useFavorites } from '../lib/favorites.ts'
import { useLang } from '../lib/lang.tsx'
import { useLoad } from '../lib/load.ts'
import { useMe } from '../lib/me.tsx'
import { NotFound } from './NotFound.tsx'

/** Any listed family, or an example, to look at but not change. */
export function FamilyPage() {
  const { t } = useLang()
  const { me, config } = useMe()
  const start = useStartDialog()
  const favorites = useFavorites()
  const id = useParams().id!
  const example = useMemo(() => (config.showExamples ? exampleFamilies(t).find(f => f.id === id) : undefined), [id, t, config])
  const { state, load } = useLoad<PublicFamily>(example ? null : `/families/${encodeURIComponent(id)}`)

  const family = example ?? state
  if (family === 'missing') return <NotFound />
  if (typeof family === 'string') return <LoadState state={family} retry={load} />
  const name = familyName(family.name, t)
  return (
    <>
      <div className="sample-bar">
        <Link className="link" to="/gallery">← {t('Back to the gallery', 'Kembali ke galeri')}</Link>
        <span><b>{name}</b> · {family.example ? t('example family, shown read-only', 'keluarga contoh, hanya untuk dilihat') : t('shown read-only', 'hanya untuk dilihat')}</span>
        {me?.family?.id !== family.id && (
          <span className="sample-do">
            <FavoriteButton name={name} on={favorites.ids.includes(family.id)} onClick={() => favorites.toggle(family.id)} />
            {!me?.family && <button className="btn sm" onClick={() => start.open({ id: family.id, name, missions: family.missions.length > 0 })}>{t('Start with a copy', 'Salin peta ini')}</button>}
          </span>
        )}
      </div>
      <FamilyMap family={family} />
    </>
  )
}
