import { useLang } from '../lib/lang.tsx'

export function LoadState({ state, retry }: { state: string; retry?(): void }) {
  const { t } = useLang()
  if (state === 'loading') return <div className="page" role="status"><span className="sr">{t('Loading the roadmap…', 'Memuat peta jalan…')}</span><Skeleton /></div>
  return (
    <section className="page">
      <div className="empty" role="alert">
        <p>{t('The roadmap could not be loaded. Check your connection.', 'Peta jalan tidak bisa dimuat. Periksa koneksi Anda.')}</p>
        <button className="btn ghost sm" onClick={retry}>{t('Try again', 'Coba lagi')}</button>
      </div>
    </section>
  )
}

/** Where something will be, while it is on its way. */
export const Skeleton = ({ cards = 3 }: { cards?: number }) => (
  <div className="skel" aria-hidden="true"><i className="head" /><i className="line" /><div className="g-grid">{Array.from({ length: cards }, (_, i) => <i key={i} />)}</div></div>
)
