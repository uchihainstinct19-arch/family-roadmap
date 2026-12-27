import { useLang } from '../lib/lang.tsx'

export function LoadState({ state, retry }: { state: string; retry(): void }) {
  const { t } = useLang()
  if (state === 'loading') return <p className="page quiet" role="status">{t('Loading the roadmap…', 'Memuat peta jalan…')}</p>
  return (
    <section className="page">
      <div className="empty" role="alert">
        <p>{t('The roadmap could not be loaded. Check your connection.', 'Peta jalan tidak bisa dimuat. Periksa koneksi Anda.')}</p>
        <button className="btn ghost sm" onClick={retry}>{t('Try again', 'Coba lagi')}</button>
      </div>
    </section>
  )
}
