import { useCallback, useEffect, useState } from 'react'
import type { Gallery as GalleryPage } from '../../server/families.ts'
import { exampleFamilies } from '../../shared/examples.ts'
import { toCard } from '../../shared/names.ts'
import type { GalleryCard } from '../../shared/types.ts'
import { FamilyCard } from '../components/FamilyCard.tsx'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { useStartDialog } from '../components/StartDialog.tsx'
import { useToast } from '../components/Toast.tsx'
import { api } from '../lib/api.ts'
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

  return (
    <section className="page wide">
      <PageHead title={t('Family gallery', 'Galeri keluarga')} kicker={t('Families × roadmaps', 'Keluarga × peta jalan')}>
        {t('Every family that starts a roadmap appears here, unless they choose to hide it. Open one to see its whole journey, then start yours.', 'Setiap keluarga yang memulai peta jalan muncul di sini, kecuali memilih menyembunyikannya. Buka salah satu untuk melihat seluruh perjalanannya, lalu mulai milik Anda.')}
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
          <button className="link" onClick={start.open}>{t('Let’s start yours', 'Ayo mulai milik Anda')}</button>
        </p>
      )}

      <div className="g-grid">
        {own && <FamilyCard card={own} own />}
        {[...cards, ...examples].map(c => <FamilyCard key={c.id} card={c} />)}
      </div>

      {state === 'loading' && <p className="quiet g-note" role="status">{t('Loading families…', 'Memuat keluarga…')}</p>}
      {state === 'failed' && (
        <div className="empty" role="alert">
          <p>{t('The families could not be loaded. Check your connection.', 'Keluarga tidak bisa dimuat. Periksa koneksi Anda.')}</p>
          <button className="btn ghost sm" onClick={() => load(next ?? undefined)}>{t('Try again', 'Coba lagi')}</button>
        </div>
      )}
      {state === 'ready' && next && <p className="g-more"><button className="btn ghost" onClick={() => load(next)}>{t('Show more', 'Tampilkan lagi')}</button></p>}
      {examples.length > 0 && <p className="quiet g-note">{t('Families marked as examples are invented.', 'Keluarga bertanda contoh adalah rekaan.')}</p>}
    </section>
  )
}
