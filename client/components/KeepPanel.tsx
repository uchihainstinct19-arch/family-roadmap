import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { familyName, noticeText } from '../../shared/names.ts'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useMe } from '../lib/me.tsx'
import { flushAll } from '../lib/save.ts'
import { SignInOptions } from './SignInOptions.tsx'
import { useToast } from './Toast.tsx'

/** Attaching a login to a name-only account, or signing out of one that has it. */
export function KeepPanel() {
  const { t } = useLang()
  const { me, config, refresh } = useMe()
  const toast = useToast()
  const navigate = useNavigate()
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#keep') document.getElementById('keep')?.scrollIntoView() }, [hash])
  if (!me || (me.anonymous && !hasLogin(config))) return null
  const before = me.family?.id

  async function kept() {
    const me = await refresh().catch(() => null)
    if (!me) return
    if (me.otherStart) { navigate('/other-start'); return }
    if (!before && me.family) {
      navigate('/missions')
      toast(me.own.missions.length
        ? t('This login already has a family. Your missions are set aside there, for you to add or delete.', 'Login ini sudah punya keluarga. Misi Anda disisihkan di sana, untuk Anda tambahkan atau hapus.')
        : t('This login already has a family. You are there now.', 'Login ini sudah punya keluarga. Anda sekarang berada di sana.'))
      return
    }
    const moved = me.family?.id !== before && me.notices.find(n => n.type === 'moved')
    toast(moved ? noticeText(moved, t) : before ? t('Your roadmap is kept', 'Peta jalan Anda tersimpan') : t('Your missions are kept', 'Misi Anda tersimpan'))
  }
  async function signOut() {
    await flushAll()
    const { error } = await authClient.signOut().catch(() => ({ error: true }))
    if (error) { toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')); return }
    await refresh().catch(() => {})
    navigate('/gallery')
  }

  return (
    <div className="col panel" id="keep">
      {me.anonymous ? <>
        <h2 className="sec">{before ? t('Keep your roadmap', 'Simpan peta jalan Anda') : t('Keep your missions', 'Simpan misi Anda')}</h2>
        <p>{before
          ? t('Attach a login, and you can open your family from any browser. It is never shown to anyone.', 'Hubungkan login agar keluarga Anda bisa dibuka dari peramban mana pun. Login tidak pernah ditampilkan kepada siapa pun.')
          : t('Attach a login, and you can open your missions from any browser. It is never shown to anyone.', 'Hubungkan login agar misi Anda bisa dibuka dari peramban mana pun. Login tidak pernah ditampilkan kepada siapa pun.')}</p>
        <SignInOptions onDone={kept} />
      </> : <>
        <h2 className="sec">{t('Your login', 'Login Anda')}</h2>
        <p>{me.email ? <>{t('You are signed in as', 'Anda masuk sebagai')} <b>{me.email}</b></> : t('You are signed in.', 'Anda sudah masuk.')}</p>
        <p className="btnrow"><button className="btn ghost sm" onClick={signOut}>{t('Sign out', 'Keluar')}</button></p>
      </>}
      {me.family && me.otherStart && <p className="quiet">{t('Another family you started is set aside:', 'Keluarga lain yang Anda mulai disisihkan:')} <Link className="link" to="/other-start">{familyName(me.otherStart.name, t)}</Link></p>}
    </div>
  )
}
