import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { familyName } from '../../shared/names.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { Avatar } from '../components/Avatar.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { SavedField } from '../components/SavedField.tsx'
import { SignInOptions } from '../components/SignInOptions.tsx'
import { useToast } from '../components/Toast.tsx'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useFamily, useMe } from '../lib/me.tsx'

export function Step01() {
  const family = useFamily()
  const { t } = useLang()
  const { me, config, refresh, change } = useMe()
  const toast = useToast()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const [listed, setListed] = useState(family.listed)
  useEffect(() => setListed(family.listed), [family.listed])
  useEffect(() => { if (hash === '#keep') document.getElementById('keep')?.scrollIntoView() }, [hash])

  async function show(next: boolean) {
    setListed(next)
    try {
      await change('/family', 'PATCH', { listed: next })
    } catch {
      setListed(!next)
      toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))
    }
  }
  async function kept() {
    const me = await refresh().catch(() => null)
    if (me?.otherStart) navigate('/other-start')
    else if (me) toast(t('Your roadmap is kept', 'Peta jalan Anda tersimpan'))
  }
  async function signOut() {
    const { error } = await authClient.signOut().catch(() => ({ error: true }))
    if (error) { toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')); return }
    await refresh().catch(() => {})
    navigate('/gallery')
  }

  return (
    <section className="page">
      <PageHead number="01" title={t('Family setup', 'Keluarga')} kicker={t('People × values', 'Anggota × nilai')}>
        {t('Every journey starts with a shared vision. Begin with who you are, then what you value.', 'Setiap perjalanan dimulai dari visi bersama. Mulailah dari siapa Anda, lalu apa yang Anda junjung.')}
      </PageHead>
      <div className="cols">
        <div className="col panel">
          <h2 className="sec">{t('Who is in this family?', 'Siapa anggota keluarga ini?')}</h2>
          <ul className="people">
            {(['wife', 'husband'] as const).map(role => {
              const m = family.members[role]
              return (
                <li key={role}>
                  <Avatar role={role} size="md" pending={!m} label="" />
                  <span><b>{m?.name ?? t('Not here yet', 'Belum bergabung')}</b><span className="quiet">{roleLabel(role, t)}</span></span>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="col panel">
          <h2 className="sec">{t('Your family', 'Keluarga Anda')}</h2>
          <div className="field"><span>{t('Family name', 'Nama keluarga')}</span><p className="fact">{familyName(family.name, t)}</p></div>
          <SavedField label={<>{t('Description', 'Deskripsi')} <em>{t('optional', 'opsional')}</em></>} rows={2} maxLength={240} value={family.description}
            placeholder={t('A sentence about who you are today', 'Satu kalimat tentang keluarga Anda saat ini')} save={description => change('/family', 'PATCH', { description })} />
          <div className="field"><span>{t('Starting year', 'Tahun mulai')}</span><p className="fact">{family.startingYear}</p></div>
          <label className="check"><input type="checkbox" checked={listed} onChange={e => show(e.target.checked)} /> {t('Show our roadmap in the family gallery', 'Tampilkan peta jalan kami di galeri keluarga')}</label>
          <p className="quiet">
            {t('The gallery shows the family name, first names, vision, values and published missions. Drafts, notes and discussions are never shown.', 'Galeri menampilkan nama keluarga, nama depan, visi, nilai, dan misi yang sudah terbit. Draf, catatan, dan diskusi tidak pernah ditampilkan.')}
          </p>
        </div>
        {(me?.anonymous ? hasLogin(config) : true) && (
          <div className="col panel" id="keep">
            <h2 className="sec">{me?.anonymous ? t('Keep your roadmap', 'Simpan peta jalan Anda') : t('Your login', 'Login Anda')}</h2>
            {me?.anonymous ? <>
              <p>{t('Attach a login, and you can open your family from any browser. It is never shown to anyone.', 'Hubungkan login agar keluarga Anda bisa dibuka dari peramban mana pun. Login tidak pernah ditampilkan kepada siapa pun.')}</p>
              <SignInOptions onDone={kept} />
            </> : <>
              <p>{me?.email ? <>{t('You are signed in as', 'Anda masuk sebagai')} <b>{me.email}</b></> : t('You are signed in.', 'Anda sudah masuk.')}</p>
              <p className="btnrow"><button className="btn ghost sm" onClick={signOut}>{t('Sign out', 'Keluar')}</button></p>
            </>}
            {me?.otherStart && <p className="quiet">{t('Another family you started is set aside:', 'Keluarga lain yang Anda mulai disisihkan:')} <Link className="link" to="/other-start">{familyName(me.otherStart.name, t)}</Link></p>}
          </div>
        )}
      </div>
    </section>
  )
}
