import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { familyName } from '../../shared/names.ts'
import { PageHead } from '../components/PageHead.tsx'
import { useToast } from '../components/Toast.tsx'
import { api } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'

/** For a person who started a family here, then signed in to a login that already had one. */
export function OtherStart() {
  const { t } = useLang()
  const { me, refresh } = useMe()
  const navigate = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const other = me?.otherStart
  if (!other) return <Navigate to="/" replace />

  async function remove() {
    setBusy(true)
    try {
      await api(`/other-start/${other!.id}`, 'DELETE')
      await refresh().catch(() => {})
      navigate('/')
    } catch {
      setBusy(false)
      toast(t('It was not removed. Try again.', 'Belum terhapus. Coba lagi.'))
    }
  }
  return (
    <section className="page">
      <PageHead title={t('You already have a family', 'Anda sudah punya keluarga')}>
        {t('This login already opens a family, so the one you just started was set aside. It is hidden from the gallery and nobody else can open it.', 'Login ini sudah membuka sebuah keluarga, jadi keluarga yang baru Anda mulai disisihkan. Keluarga itu tidak tampil di galeri dan tidak bisa dibuka orang lain.')}
      </PageHead>
      <div className="panel">
        <p className="fact">{familyName(other.name, t)}</p>
        {other.description && <p>{other.description}</p>}
        <p className="quiet">{t('Removing it cannot be undone. Your missions stay with you either way.', 'Penghapusan tidak bisa dibatalkan. Misi Anda tetap milik Anda.')}{me.own.missions.length > 0 && <> <Link className="link" to="/missions">{t('See the missions from it', 'Lihat misi dari sana')}</Link></>}</p>
        <p className="btnrow">
          <button className="btn ghost" disabled={busy} onClick={remove}>{t('Remove it', 'Hapus')}</button>
          <Link className="btn" role="button" to="/">{t('Keep it for now', 'Simpan dulu')}</Link>
        </p>
      </div>
    </section>
  )
}
