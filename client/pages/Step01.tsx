import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { familyName, noticeText } from '../../shared/names.ts'
import { InviteBlock } from '../components/InviteBlock.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { PeopleFields } from '../components/PeopleFields.tsx'
import { SavedField } from '../components/SavedField.tsx'
import { SignInOptions } from '../components/SignInOptions.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { ValuesEditor } from '../components/ValuesEditor.tsx'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useFamily, useMe } from '../lib/me.tsx'
import { flushAll } from '../lib/save.ts'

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

  const save = (patch: object) => change('/family', 'PATCH', patch)
  async function show(next: boolean) {
    setListed(next)
    try {
      await save({ listed: next })
    } catch {
      setListed(!next)
      toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))
    }
  }
  async function kept() {
    const me = await refresh().catch(() => null)
    if (me?.otherStart) navigate('/other-start')
    else if (me) {
      const moved = me.family?.id !== family.id && me.notices.find(n => n.type === 'moved')
      toast(moved ? noticeText(moved, t) : t('Your roadmap is kept', 'Peta jalan Anda tersimpan'))
    }
  }
  async function signOut() {
    await flushAll()
    const { error } = await authClient.signOut().catch(() => ({ error: true }))
    if (error) { toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')); return }
    await refresh().catch(() => {})
    navigate('/gallery')
  }

  const auto = family.name.auto
  return <>
    <StepStrip current="family" />
    <section className="page">
      <PageHead number="01" title={t('Family setup', 'Keluarga')} kicker={t('People × values', 'Anggota × nilai')}>
        {t('Every journey starts with a shared vision. Begin with who you are, then what you value.', 'Setiap perjalanan dimulai dari visi bersama. Mulailah dari siapa Anda, lalu apa yang Anda junjung.')}
      </PageHead>
      <div className="cols">
        <div className="col panel">
          <h2 className="sec">{t('Who is in this family?', 'Siapa anggota keluarga ini?')}</h2>
          <PeopleFields />
          <h2 className="sec">{t('Invite your partner', 'Undang pasangan Anda')}</h2>
          <InviteBlock />
        </div>
        <div className="col panel">
          <h2 className="sec">{t('Your family', 'Keluarga Anda')}</h2>
          <SavedField name="name" label={t('Family name', 'Nama keluarga')} inputClass="big" maxLength={60} value={familyName(family.name, t)}
            placeholder={auto ? familyName(family.name, t) : undefined} save={name => save({ name })} />
          <p className="quiet hint">
            {auto ? t('Filled in from your names. Edit it whenever you like.', 'Terisi otomatis dari nama Anda. Bisa diubah kapan saja.')
              : t('Clear the field to fill it in from your names again.', 'Kosongkan untuk mengisi otomatis dari nama Anda lagi.')}
          </p>
          <SavedField name="description" label={<>{t('Description', 'Deskripsi')} <em>{t('optional', 'opsional')}</em></>} rows={2} maxLength={240} value={family.description}
            placeholder={t('A sentence about who you are today', 'Satu kalimat tentang keluarga Anda saat ini')} save={description => save({ description })} />
          <SavedField name="startingYear" label={t('Starting year', 'Tahun mulai')} className="short" value={String(family.startingYear)} year={{ min: 1950, max: 2100 }}
            refused={t('Choose a year from 1950 to 2100.', 'Pilih tahun antara 1950 dan 2100.')} save={year => save({ startingYear: Number(year) })} />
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
      <ValuesEditor />
      <footer className="page-foot">
        {family.values.length
          ? <><Link className="btn" to="/vision">{t('Continue', 'Lanjut')}</Link><Link className="link" to="/missions">{t('Skip the vision and write missions', 'Lewati visi dan tulis misi')}</Link></>
          : <><button className="btn" disabled>{t('Continue', 'Lanjut')}</button><span className="why">{t('Add a name and at least one value to continue.', 'Isi nama dan minimal satu nilai untuk melanjutkan.')}</span></>}
      </footer>
    </section>
  </>
}
