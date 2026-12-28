import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Gallery as GalleryPage } from '../../server/families.ts'
import { exampleFamilies } from '../../shared/examples.ts'
import { toCard } from '../../shared/names.ts'
import type { GalleryCard, PublicFamily } from '../../shared/types.ts'
import { FamilyCard } from '../components/FamilyCard.tsx'
import { Icon } from '../components/Icon.tsx'
import { Skeleton } from '../components/LoadState.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { useStartDialog } from '../components/StartDialog.tsx'
import { useToast } from '../components/Toast.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useFavorites } from '../lib/favorites.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'

export function Gallery() {
  const { t } = useLang()
  const { config } = useMe()
  const start = useStartDialog()
  const toast = useToast()
  const [own, setOwn] = useState<GalleryPage['own']>(null)
  const [cards, setCards] = useState<GalleryCard[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  const load = useCallback(async (cursor?: string) => {
    setState('loading')
    try {
      const page = await api<GalleryPage>(`/gallery${cursor ? `?cursor=${cursor}` : ''}`)
      setOwn(page.own)
      setCards(c => (cursor ? [...c, ...page.cards] : page.cards))
      setNext(page.next)
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [])
  useEffect(() => { load() }, [load])

  const favorites = useFavorites()
  const [only, setOnly] = useState(false)
  /** Every favorite that is still shown to visitors, wherever it is in the gallery. */
  const [kept, setKept] = useState<GalleryCard[] | null | 'failed'>(null)
  const loadKept = useCallback(() => {
    let current = true
    const examples = config.showExamples ? exampleFamilies(t) : []
    setKept(null)
    Promise.all(favorites.ids.map(async id => {
      const example = examples.find(f => f.id === id)
      if (example || id.startsWith('example-')) return example ?? null
      return api<PublicFamily>(`/families/${encodeURIComponent(id)}`).catch(e => {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
      })
    })).then(all => { if (current) setKept(all.flatMap(f => (f ? [toCard(f)] : []))) }, () => { if (current) setKept('failed') })
    return () => { current = false }
  }, [favorites.ids, config, t])
  useEffect(() => { if (only) return loadKept() }, [only, loadKept])

  async function toggle() {
    if (!own) return
    const listed = !own.listed
    try {
      await api('/family', 'PATCH', { listed })
      setOwn({ ...own, listed })
      toast(listed ? t('Your family is shown in the gallery', 'Keluarga Anda tampil di galeri') : t('Your family is hidden from the gallery', 'Keluarga Anda disembunyikan dari galeri'))
    } catch {
      toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))
    }
  }

  // Examples come last, once every real family is on the page.
  const examples = config.showExamples && state === 'ready' && !next ? exampleFamilies(t).map(toCard) : []

  const card = (c: GalleryCard) => <FamilyCard key={c.id} card={c} favorite={favorites.ids.includes(c.id)} onFavorite={() => favorites.toggle(c.id)} />

  return (
    <section className="page wide">
      <PageHead title={t('Family gallery', 'Galeri keluarga')} kicker={t('Families × roadmaps', 'Keluarga × peta jalan')}>
        {t('A family that plans together grows in the same direction. A family map turns what you value into a vision, and the vision into steps you can take year by year. See how other families draw theirs, then begin your own.', 'Keluarga yang merencanakan bersama akan bertumbuh ke arah yang sama. Peta keluarga mengubah nilai yang Anda junjung menjadi visi, lalu visi menjadi langkah nyata dari tahun ke tahun. Lihat bagaimana keluarga lain menyusun petanya, lalu mulailah milik Anda.')}
      </PageHead>

      {own ? (
        <p className={`g-own ${own.listed ? '' : 'off'}`}>
          <Icon name={own.listed ? 'eye' : 'lock'} size={16} />
          <span>{own.listed ? t('Your family is shown in the gallery.', 'Keluarga Anda tampil di galeri.') : t('Your family is hidden from the gallery.', 'Keluarga Anda disembunyikan dari galeri.')}</span>
          <button className="link" onClick={toggle}>{own.listed ? t('Hide it', 'Sembunyikan') : t('Show it', 'Tampilkan')}</button>
        </p>
      ) : state === 'ready' && (
        <p className="g-own">
          <Icon name="album" size={16} />
          <span>{t('Your family can be here too. It takes a name to begin.', 'Keluarga Anda juga bisa ada di sini. Cukup sebuah nama untuk memulai.')}</span>
          <button className="link" onClick={() => start.open()}>{t('Let’s start yours', 'Ayo mulai milik Anda')}</button>
        </p>
      )}

      {(only || favorites.ids.length > 0) && (
        <div className="seg g-filter" role="group" aria-label={t('Which families', 'Keluarga mana')}>
          <button aria-pressed={!only} onClick={() => setOnly(false)}>{t('All families', 'Semua keluarga')}</button>
          <button aria-pressed={only} onClick={() => setOnly(true)}>{t('Favorites', 'Favorit')} · {favorites.ids.length}</button>
        </div>
      )}

      {only ? <>
        <div className="g-grid">{Array.isArray(kept) && kept.map(card)}</div>
        {kept === null && <p className="quiet g-note" role="status">{t('Loading families…', 'Memuat keluarga…')}</p>}
        {kept === 'failed' && <Failed retry={loadKept} />}
        {kept?.length === 0 && <p className="quiet g-note">{t('No favorites to show. Press the heart on a family to keep it here.', 'Belum ada favorit untuk ditampilkan. Tekan tanda hati pada sebuah keluarga untuk menyimpannya di sini.')}</p>}
      </> : <>
      <div className="g-grid">
        {own && <FamilyCard card={own} own />}
        {[...cards, ...examples].map(card)}
      </div>

      {state === 'loading' && <><p className="sr" role="status">{t('Loading families…', 'Memuat keluarga…')}</p><Skeleton /></>}
      {state === 'failed' && <Failed retry={() => load(next ?? undefined)} />}
      {state === 'ready' && next && <p className="g-more"><button className="btn ghost" onClick={() => load(next)}>{t('Show more', 'Tampilkan lagi')}</button></p>}
      {examples.length > 0 && <p className="quiet g-note">{t('Families marked as examples are invented.', 'Keluarga bertanda contoh adalah rekaan.')}</p>}
      </>}
      <p className="quiet g-note">{t('We never sell or share your data.', 'Data Anda tidak pernah kami jual atau bagikan.')} <Link className="link" to="/faq">{t('How we treat it', 'Cara kami menjaganya')}</Link></p>
    </section>
  )
}

function Failed({ retry }: { retry(): void }) {
  const { t } = useLang()
  return (
    <div className="empty" role="alert">
      <p>{t('The families could not be loaded. Check your connection.', 'Keluarga tidak bisa dimuat. Periksa koneksi Anda.')}</p>
      <button className="btn ghost sm" onClick={retry}>{t('Try again', 'Coba lagi')}</button>
    </div>
  )
}
