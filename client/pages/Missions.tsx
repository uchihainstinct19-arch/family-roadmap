import { Fragment, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { AlignmentFacts } from '../../shared/alignment.ts'
import { horizonYear, otherRole } from '../../shared/names.ts'
import { isSubmitted } from '../../shared/steps.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { Aside } from '../components/desk/Panel.tsx'
import { Icon } from '../components/Icon.tsx'
import { MissionEditor } from '../components/MissionEditor.tsx'
import { EmptyList, FlagTable, MissionList, useWriting } from '../components/MissionList.tsx'
import { OtherStartList } from '../components/OtherStartList.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { flushAll, missionHolding, sendHeld } from '../lib/save.ts'

/** Step 03: what each wants for the family, written in private. */
export function Missions() {
  const { t } = useLang()
  const { change } = useMe()
  const family = useFamily()
  const toast = useToast()
  const { mine, partner: theirs } = family.written, submitted = isSubmitted(mine)
  const { open, setOpen, busy, setBusy, write, remove, failed } = useWriting()
  const facts: AlignmentFacts = { values: family.values, vision: family.vision, horizonYear: horizonYear(family) }
  const closed = !family.values.length
  const theirsFirst = useSearchParams()[0].get('of') === otherRole(family.role)
  const me = family.members[family.role]!.name, role = otherRole(family.role)
  const partner = family.members[role]?.name ?? (family.partnerName || roleLabel(role, t))

  const own = mine.find(m => m.id === open), shown = own ?? theirs?.find(m => m.id === open)
  const [wasOwn, setWasOwn] = useState(true)
  useEffect(() => { if (shown) setWasOwn(Boolean(own)) }, [shown, own])
  useEffect(() => {
    if (!open || shown) return
    setOpen(null)
    toast(wasOwn ? t('That mission is no longer here', 'Misi itu sudah tidak ada') : t(`${partner} is revising these missions`, `${partner} sedang memperbaiki misinya`))
  }, [open, shown])

  async function submit() {
    if (busy) return
    setBusy(true)
    try {
      const unsaved = (await flushAll()).filter(f => f.name.startsWith('mission ')), holding = missionHolding(mine, unsaved)
      if (holding) {
        setOpen(holding.id)
        toast(t('Something in this mission is not saved. Look for the note next to it, then submit again.', 'Ada yang belum tersimpan di misi ini. Cari catatan di dekatnya, lalu kirim lagi.'))
      } else if (unsaved.some(f => !f.held)) toast(t('Your last words are not saved yet. Try again in a moment.', 'Tulisan terakhir Anda belum tersimpan. Coba lagi sebentar.'))
      else {
        await change('/missions/submit', 'POST')
        toast(t('Your missions are submitted', 'Misi Anda sudah terkirim'))
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'untitled' && e.id) {
        setOpen(e.id)
        toast(t('Give every mission a title before you submit', 'Beri judul setiap misi sebelum mengirim'))
      } else failed()
    }
    setBusy(false)
  }
  const reopen = () => change('/missions/reopen', 'POST').then(() => {
    sendHeld()
    toast(t('Your missions are private drafts again', 'Misi Anda kembali menjadi draf pribadi'))
  }, failed)

  return <>
    <StepStrip current="missions" />
    <section className="page">
      <PageHead number="03" title={t('Individual missions', 'Misi pribadi')} kicker={`${me} · ${t('must × want × can', 'harus × ingin × mampu')}`}>
        {t('Write what you want for this family in your own words. Your drafts stay private until you submit them for alignment.', 'Tulis apa yang Anda inginkan untuk keluarga ini dengan kata-kata sendiri. Draf Anda tetap pribadi sampai dikirim untuk diselaraskan.')}
      </PageHead>
      {family.vision && (
        <blockquote className="vision-quote"><span className="cap">{t('Our vision', 'Visi kami')} · {family.vision.horizonYear}</span>{family.vision.statement}</blockquote>
      )}
      <div className="cols wide-left">
        <div className="col">
          {[
            <Fragment key="own">
              <div className="sec-row">
                <h2 className="sec">{submitted ? t('Submitted', 'Terkirim') : t('Drafts', 'Draf')} · {mine.length}</h2>
                {!closed && !submitted && <button className="btn ghost sm" disabled={busy} onClick={write}>{t('New mission', 'Misi baru')}</button>}
              </div>
              {mine.length > 0 && <MissionList missions={mine} facts={facts} onOpen={setOpen} />}
              {closed ? (
                <div className="empty">
                  <p>{t('Add your first family value, and this step opens.', 'Tambahkan nilai keluarga pertama Anda, lalu langkah ini terbuka.')}</p>
                  <Link className="btn sm" to="/family">{t('Back to family setup', 'Kembali ke keluarga')}</Link>
                </div>
              ) : !mine.length && <EmptyList busy={busy} write={write} />}
              <OtherStartList closed={closed} submitted={submitted} />
            </Fragment>,
            <section key="theirs" aria-labelledby="theirs">
              <div className="sec-row"><h2 className="sec" id="theirs">{t('Missions of', 'Misi')} {partner}</h2></div>
              {theirs ? <MissionList missions={theirs} facts={facts} onOpen={setOpen} />
                : family.members[role]
                  ? <p className="private"><Icon name="lock" size={16} />{t(`${partner} is writing privately. You will see these missions once they are submitted.`, `${partner} sedang menulis secara pribadi. Anda akan melihat misinya setelah dikirim.`)}</p>
                  : <p className="quiet">{t('Your partner has not joined yet.', 'Pasangan Anda belum bergabung.')} <Link className="link" to="/family">{t('Invite your partner', 'Undang pasangan Anda')}</Link></p>}
            </section>,
          ][theirsFirst ? 'toReversed' : 'slice']()}
        </div>
        <Aside><FlagTable /></Aside>
      </div>
      {(submitted || !closed) && <footer className="page-foot">
        {submitted ? <>
          <span className="ok-line"><i />{family.members[role] ? t(`Submitted. ${partner} can read them.`, `Terkirim. ${partner} bisa membacanya.`) : t('Submitted. Your partner can read them after joining.', 'Terkirim. Pasangan Anda bisa membacanya setelah bergabung.')}</span>
          <button className="link" onClick={reopen}>{t('Reopen and revise my missions', 'Buka kembali dan perbaiki misi saya')}</button>
        </> : <>
          <button className="btn" disabled={!mine.length || busy} onClick={submit}>{t('Submit my missions for alignment', 'Kirim misi saya untuk diselaraskan')}</button>
          <span className="why">{mine.length
            ? t(`${mine.length} mission${mine.length === 1 ? '' : 's'} · only you can see them until you submit.`, `${mine.length} misi · hanya Anda yang bisa melihatnya sampai dikirim.`)
            : t('Write at least one mission first.', 'Tulis minimal satu misi dahulu.')}</span>
        </>}
      </footer>}
    </section>
    {shown && <MissionEditor key={shown.id} mission={shown} values={family.values} facts={facts}
      editable={Boolean(own) && !submitted} state={shown.submitted ? t('Submitted', 'Terkirim') : t('Private draft', 'Draf pribadi')}
      note={!own ? t(`This mission belongs to ${partner}. You can edit it together once the review begins.`, `Misi ini milik ${partner}. Bisa diubah bersama setelah tinjauan dimulai.`)
        : submitted && <>{t('Submitted.', 'Terkirim.')} <button className="link" onClick={reopen}>{t('Reopen your submission', 'Buka kembali kiriman Anda')}</button> {t('to edit it.', 'untuk mengubahnya.')}</>}
      onClose={() => setOpen(null)} onDelete={() => remove(shown.id)} />}
  </>
}
