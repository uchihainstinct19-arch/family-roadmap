import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { otherRole } from '../../shared/names.ts'
import { waitingFor } from '../../shared/desk.ts'
import { begun, isSubmitted } from '../../shared/steps.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { Aside } from '../components/desk/Panel.tsx'
import { Icon } from '../components/Icon.tsx'
import { EmptyList, FlagTable, MissionList } from '../components/MissionList.tsx'
import { OtherStartList } from '../components/OtherStartList.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { ApiError } from '../lib/api.ts'
import { useDesk } from '../lib/desk.tsx'
import { view } from '../lib/kept.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { nextStep } from '../lib/next.ts'
import { flushAll, missionHolding } from '../lib/save.ts'
import { useReopen } from '../lib/submit.ts'

/** Step 03: what each wants for the family, written in private. */
export function Missions() {
  const { t } = useLang()
  const { change } = useMe()
  const family = useFamily()
  const toast = useToast()
  const { mine, partner: theirs } = family.written, together = begun(family), submitted = isSubmitted(mine)
  const { select, write, busy: starting } = useDesk(), reopen = useReopen()
  const [busy, setBusy] = useState(false)
  const closed = !family.values.length
  const theirsFirst = [useSearchParams()[0].get('of'), view.use()].includes(otherRole(family.role))
  const me = family.members[family.role]!.name, role = otherRole(family.role)
  const partner = family.members[role]?.name ?? (family.partnerName || roleLabel(role, t))

  /** The way on once these are submitted. */
  const step = waitingFor(family).find(w => w !== 'invite' && w !== 'vision'), next = submitted && step && nextStep(step, family, t)

  async function submit() {
    if (busy) return
    setBusy(true)
    try {
      const unsaved = (await flushAll()).filter(f => f.name.startsWith('mission ')), holding = missionHolding(mine, unsaved)
      if (holding) {
        select({ kind: 'mission', id: holding.id })
        toast(t('Something in this mission is not saved. Look for the note next to it, then submit again.', 'Ada yang belum tersimpan di misi ini. Cari catatan di dekatnya, lalu kirim lagi.'))
      } else if (unsaved.some(f => !f.held)) toast(t('Your last words are not saved yet. Try again in a moment.', 'Tulisan terakhir Anda belum tersimpan. Coba lagi sebentar.'))
      else {
        await change('/missions/submit', 'POST')
        toast(t('Your missions are submitted', 'Misi Anda sudah terkirim'))
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'untitled' && e.id) {
        select({ kind: 'mission', id: e.id })
        toast(t('Give every mission a title before you submit', 'Beri judul setiap misi sebelum mengirim'))
      } else toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
    }
    setBusy(false)
  }

  return <>
    <StepStrip current="missions" />
    <section className="page">
      <PageHead number="03" title={t('Individual missions', 'Misi pribadi')} kicker={`${me} · ${t('must × want × can', 'harus × ingin × mampu')}`}>
        {t('Write what you want for this family in your own words. Your drafts stay private until you submit them for alignment.', 'Tulis apa yang Anda inginkan untuk keluarga ini dengan kata-kata sendiri. Draf Anda tetap pribadi sampai dikirim untuk diselaraskan.')}
      </PageHead>
      {family.vision && (
        <blockquote className="vision-quote"><span className="cap">{t('Our vision', 'Visi kami')} · {family.vision.horizonYear}</span>{family.vision.statement}</blockquote>
      )}
      <div className="sides">
        {[
          <section key="own" aria-labelledby="own">
            <div className="sec-row">
              <h2 className="sec" id="own">{together ? t('Your missions', 'Misi Anda') : submitted ? t('Submitted', 'Terkirim') : t('Drafts', 'Draf')} · {mine.length}</h2>
              {!closed && (together || !submitted) && <button className="key sm" disabled={starting} onClick={write}>+ {t('New mission', 'Misi baru')}</button>}
            </div>
            {mine.length > 0 && <MissionList missions={mine} by={family.role} />}
            {closed ? (
              <div className="empty">
                <p>{t('Add your first family value, and this step opens.', 'Tambahkan nilai keluarga pertama Anda, lalu langkah ini terbuka.')}</p>
                <Link className="btn sm" to="/values">{t('Choose your values', 'Pilih nilai Anda')}</Link>
              </div>
            ) : !mine.length && <EmptyList />}
            <OtherStartList closed={closed} submitted={submitted && !together} />
          </section>,
          <section key="theirs" aria-labelledby="theirs">
            <div className="sec-row"><h2 className="sec" id="theirs">{t('Missions of', 'Misi')} {partner}</h2></div>
            {theirs ? <MissionList missions={theirs} by={role} />
              : family.members[role]
                ? <p className="private"><Icon name="lock" size={16} />{t(`${partner} is writing privately. You will see these missions once they are submitted.`, `${partner} sedang menulis secara pribadi. Anda akan melihat misinya setelah dikirim.`)}</p>
                : <p className="quiet">{t('Your partner has not joined yet.', 'Pasangan Anda belum bergabung.')} <Link className="link" to="/family">{t('Invite your partner', 'Undang pasangan Anda')}</Link></p>}
          </section>,
        ][theirsFirst ? 'toReversed' : 'slice']()}
      </div>
      <Aside><FlagTable /></Aside>
      {(submitted || !closed) && <footer className="page-foot">
        {submitted ? <>
          {next ? <Link className="btn" to={next.to}>{next.action}</Link> : <Link className="btn" to="/journey">{t('Open our journey', 'Buka perjalanan kami')}</Link>}
          {!together && <><span className="ok-line"><i />{family.members[role] ? t(`Submitted. ${partner} can read them.`, `Terkirim. ${partner} bisa membacanya.`) : t('Submitted. Your partner can read them after joining.', 'Terkirim. Pasangan Anda bisa membacanya setelah bergabung.')}</span>
          <button className="link" onClick={reopen}>{t('Reopen and revise my missions', 'Buka kembali dan perbaiki misi saya')}</button></>}
          {together && <span className="why">{next ? next.title : t('Your roadmap is published.', 'Peta jalan Anda sudah terbit.')}</span>}
        </> : <>
          <button className="btn" disabled={!mine.length || busy} onClick={submit}>{t('Submit my missions for alignment', 'Kirim misi saya untuk diselaraskan')}</button>
          <span className="why">{mine.length
            ? t(`${mine.length} mission${mine.length === 1 ? '' : 's'} · only you can see them until you submit.`, `${mine.length} misi · hanya Anda yang bisa melihatnya sampai dikirim.`)
            : t('Write at least one mission first.', 'Tulis minimal satu misi dahulu.')}</span>
        </>}
      </footer>}
    </section>
  </>
}
