import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { writtenBy } from '../../shared/desk.ts'
import { otherRole } from '../../shared/names.ts'
import { begun, isSubmitted } from '../../shared/steps.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { Avatar } from '../components/Avatar.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'

/** Step 04: whether both have submitted. Either can then open the review for the two of them. */
export function Ready() {
  const { t } = useLang(), { change, sync } = useMe(), toast = useToast(), navigate = useNavigate()
  const family = useFamily(), written = writtenBy(family), together = begun(family), [busy, setBusy] = useState(false)
  const other = otherRole(family.role), partner = family.members[other]?.name ?? (family.partnerName || roleLabel(other, t))
  const ready = { wife: isSubmitted(written.wife), husband: isSubmitted(written.husband) }
  async function start() {
    setBusy(true)
    try {
      await change('/family/review/start', 'POST')
      navigate('/compare')
    } catch (e) {
      setBusy(false)
      if (e instanceof ApiError && e.code === 'waiting') { sync(); toast(t('One of you has reopened their missions. Wait until both are submitted.', 'Salah satu membuka kembali misinya. Tunggu sampai keduanya terkirim.')) }
      else toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
    }
  }
  const side = (role: 'wife' | 'husband') => {
    const member = family.members[role], count = written[role].length
    return (
      <div className={`ready-side ${ready[role] ? 'yes' : ''}`}>
        <Avatar role={role} size="xl" pending={!member} label="" />
        <h2>{member?.name ?? roleLabel(role, t)}</h2>
        <p className="state">{ready[role] ? t('Ready', 'Siap') : !member ? t('Not joined yet', 'Belum bergabung') : t('Still writing', 'Masih menulis')}</p>
        <p className="quiet">{ready[role] ? t(`${count} mission${count === 1 ? '' : 's'} submitted`, `${count} misi terkirim`)
          : role === family.role ? <Link className="link" to="/missions">{t('Submit your missions', 'Kirim misi Anda')}</Link>
            : member ? t('You will be told when they submit.', 'Anda akan diberi tahu saat misinya dikirim.') : <Link className="link" to="/family">{t('Invite your partner', 'Undang pasangan Anda')}</Link>}</p>
      </div>
    )
  }
  return <>
    <StepStrip current="ready" />
    <section className="page">
      <PageHead number="04" title={t('Partner readiness', 'Kesiapan pasangan')} kicker={t('You & me', 'Anda & saya')}>
        {t('The review opens once both of you have submitted. Then you see each other’s missions side by side.', 'Tinjauan terbuka setelah Anda berdua mengirim. Lalu Anda melihat misi masing-masing berdampingan.')}
      </PageHead>
      <div className="ready-pair">{side('wife')}<span className="and" aria-hidden="true">&amp;</span>{side('husband')}</div>
      <footer className="page-foot">
        {together ? <Link className="btn" to="/compare">{t('Open the comparison', 'Buka perbandingan')}</Link> : <>
          <button className="btn" disabled={busy || !ready.wife || !ready.husband} onClick={start}>{t('Review our missions together', 'Tinjau misi kita bersama')}</button>
          <span className="why">{!ready[family.role] ? t('Submit your own missions first.', 'Kirim misi Anda sendiri dahulu.')
            : !ready[other] ? t(`Waiting for ${partner}.`, `Menunggu ${partner}.`)
              : t('From then on you can both edit every mission.', 'Sejak itu Anda berdua bisa mengubah semua misi.')}</span>
        </>}
      </footer>
    </section>
  </>
}
