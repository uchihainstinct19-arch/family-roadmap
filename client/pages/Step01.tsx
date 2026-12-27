import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { familyName, orderValues, valueName } from '../../shared/names.ts'
import { InviteBlock } from '../components/InviteBlock.tsx'
import { KeepPanel } from '../components/KeepPanel.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { PeopleFields } from '../components/PeopleFields.tsx'
import { SavedField } from '../components/SavedField.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'

export function Step01() {
  const family = useFamily()
  const { t } = useLang()
  const { change } = useMe()
  const toast = useToast()
  const [listed, setListed] = useState(family.listed)
  useEffect(() => setListed(family.listed), [family.listed])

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
  const auto = family.name.auto
  return <>
    <StepStrip current="family" />
    <section className="page">
      <PageHead number="01" title={t('Family setup', 'Keluarga')} kicker={t('People × values', 'Anggota × nilai')}>
        {t('Every journey starts with a shared vision. Begin with who you are, then what you value.', 'Setiap perjalanan dimulai dari visi bersama. Mulailah dari siapa Anda, lalu apa yang Anda junjung.')}
      </PageHead>
      <div className="cols">
        <div className="col">
          <div className="panel">
            <h2 className="sec">{t('Who is in this family?', 'Siapa anggota keluarga ini?')}</h2>
            <PeopleFields />
            <h2 className="sec">{t('Invite your partner', 'Undang pasangan Anda')}</h2>
            <InviteBlock />
          </div>
          <KeepPanel />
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
      </div>
      <div className="panel own-values-link">
        <h2 className="sec">{t('Family values', 'Nilai keluarga')}</h2>
        {family.values.length > 0 && <p className="tagrow">{orderValues(family.values).map(v => <span key={v.id} className="tag">{valueName(v, t)}</span>)}</p>}
        <Link className="btn ghost sm" to="/values">{family.values.length ? t('Arrange your values', 'Atur nilai Anda') : t('Choose your values', 'Pilih nilai Anda')}</Link>
      </div>
      <SetupFoot />
    </section>
  </>
}

/** The way on from step 01, which has two pages. */
export function SetupFoot() {
  const { t } = useLang()
  const family = useFamily()
  return (
    <footer className="page-foot">
      {family.values.length
        ? <><Link className="btn" to="/vision">{t('Continue', 'Lanjut')}</Link><Link className="link" to="/missions">{t('Skip the vision and write missions', 'Lewati visi dan tulis misi')}</Link></>
        : <><button className="btn" disabled>{t('Continue', 'Lanjut')}</button><span className="why">{t('Add a name and at least one value to continue.', 'Isi nama dan minimal satu nilai untuk melanjutkan.')}</span></>}
    </footer>
  )
}
