import { Link } from 'react-router'
import { useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { useReopen } from '../lib/submit.ts'

/** Why no mission can be written now, and what to do about it. */
export function Unwritable() {
  const { t } = useLang()
  const { writing, write, busy } = useDesk()
  const reopen = useReopen()
  return (
    <div className="facts">
      <h2>{t('New mission', 'Misi baru')}</h2>
      {writing === 'no-values' ? <>
        <p>{t('Missions grow from what your family values. Choose at least one value first.', 'Misi tumbuh dari nilai keluarga Anda. Pilih minimal satu nilai dahulu.')}</p>
        <Link className="btn sm" to="/values">{t('Choose your values', 'Pilih nilai Anda')}</Link>
      </> : writing === 'submitted' ? <>
        <p>{t('Your missions are submitted, so your partner can rely on them. Reopen them to write another.', 'Misi Anda sudah terkirim, sehingga pasangan Anda dapat mengandalkannya. Buka kembali untuk menulis yang lain.')}</p>
        <button className="btn sm" onClick={reopen}>{t('Reopen my missions', 'Buka kembali misi saya')}</button>
      </> : <button className="btn sm" disabled={busy} onClick={write}>{t('Write a mission', 'Tulis misi')}</button>}
    </div>
  )
}
