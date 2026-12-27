import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { alignment, type AlignmentFacts } from '../../shared/alignment.ts'
import { horizonYear, otherRole } from '../../shared/names.ts'
import type { WrittenMission } from '../../shared/types.ts'
import { categoryName, FLAGS, flagInfo, roleLabel } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { FlagMark, Pips } from '../components/marks.tsx'
import { MissionEditor } from '../components/MissionEditor.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'

/** Step 03: what each wants for the family, written in private. */
export function Missions() {
  const { t } = useLang()
  const { change, sync } = useMe()
  const family = useFamily()
  const toast = useToast()
  const { mine } = family.written
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const facts: AlignmentFacts = { values: family.values, vision: family.vision, horizonYear: horizonYear(family) }
  const closed = !family.values.length
  const me = family.members[family.role]!.name, partner = family.members[otherRole(family.role)]

  const shown = mine.find(m => m.id === open)
  useEffect(() => {
    if (!open || shown) return
    setOpen(null)
    toast(t('That mission is no longer here', 'Misi itu sudah tidak ada'))
  }, [open, shown])

  async function write() {
    if (busy) return
    setBusy(true)
    try {
      const { id } = await api<{ id: string }>('/missions', 'POST')
      if (await sync()) setOpen(id)
    } catch (e) {
      toast(e instanceof ApiError && e.code === 'full'
        ? t('A hundred missions is the most. Delete one to write another.', 'Paling banyak seratus misi. Hapus satu untuk menulis yang lain.')
        : t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
    }
    setBusy(false)
  }
  async function remove(id: string) {
    setOpen(null)
    try {
      await change(`/missions/${id}`, 'DELETE')
      toast(t('Mission deleted', 'Misi dihapus'))
    } catch {
      toast(t('It was not deleted. Try again.', 'Belum terhapus. Coba lagi.'))
    }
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
      <div className="cols wide-left">
        <div className="col">
          <div className="sec-row">
            <h2 className="sec">{t('Drafts', 'Draf')} · {mine.length}</h2>
            {!closed && <button className="btn ghost sm" disabled={busy} onClick={write}>{t('New mission', 'Misi baru')}</button>}
          </div>
          {mine.length > 0 && <MissionList missions={mine} facts={facts} onOpen={setOpen} />}
          {closed ? (
            <div className="empty">
              <p>{t('Add your first family value, and this step opens.', 'Tambahkan nilai keluarga pertama Anda, lalu langkah ini terbuka.')}</p>
              <Link className="btn sm" to="/family">{t('Back to family setup', 'Kembali ke keluarga')}</Link>
            </div>
          ) : !mine.length && (
            <div className="empty">
              <p>{t('No missions yet.', 'Belum ada misi.')}</p>
              <p className="quiet">{t('Start with the one thing that must happen for your family, then add what you hope for.', 'Mulai dari satu hal yang harus terjadi bagi keluarga Anda, lalu tambahkan harapan Anda.')}</p>
              <button className="btn sm" disabled={busy} onClick={write}>{t('Write your first mission', 'Tulis misi pertama Anda')}</button>
            </div>
          )}
          <div className="sec-row"><h2 className="sec">{t('Missions of', 'Misi')} {partner?.name ?? (family.partnerName || roleLabel(otherRole(family.role), t))}</h2></div>
          <p className="quiet">{t('Your partner has not joined yet.', 'Pasangan Anda belum bergabung.')} <Link className="link" to="/family">{t('Invite your partner', 'Undang pasangan Anda')}</Link></p>
        </div>
        <FlagTable />
      </div>
    </section>
    {shown && <MissionEditor key={shown.id} mission={shown} values={family.values} facts={facts} editable state={t('Private draft', 'Draf pribadi')} onClose={() => setOpen(null)} onDelete={() => remove(shown.id)} />}
  </>
}

function MissionList({ missions, facts, onOpen }: { missions: WrittenMission[]; facts: AlignmentFacts; onOpen(id: string): void }) {
  const { t } = useLang()
  return (
    <ul className="mlist">
      {missions.map(m => (
        <li key={m.id} className="mrow">
          <button className="mrow-main" onClick={() => onOpen(m.id)}>
            <span className="mrow-title">{m.title || t('Untitled mission', 'Misi tanpa judul')}</span>
            <span className="mrow-meta"><FlagMark flag={m.flag} /><span>{categoryName(m.category, t)}</span><span className="dur">{duration(m.years, t)}</span></span>
          </button>
          <Pips alignment={alignment(m, facts)} />
        </li>
      ))}
    </ul>
  )
}

function FlagTable() {
  const { t } = useLang()
  return (
    <div className="col panel">
      <h2 className="sec">{t('Three ways to flag a mission', 'Tiga cara menandai misi')}</h2>
      <table className="cls-table">
        <thead><tr><th>{t('Flag', 'Tanda')}</th><th>{t('Meaning', 'Arti')}</th><th>{t('Example', 'Contoh')}</th></tr></thead>
        <tbody>
          {FLAGS.map(f => {
            const { meaning, question, example } = flagInfo(f, t)
            return <tr key={f}><td><FlagMark flag={f} /></td><td><b>{meaning}</b><br /><span className="quiet">{question}</span></td><td>{example}</td></tr>
          })}
        </tbody>
      </table>
      <p className="quiet">{t('A mission has one flag, and a value from 0 to 10 for each of the three. You can adjust the values at any time as your thinking changes.', 'Satu misi punya satu tanda, dan nilai 0 sampai 10 untuk ketiganya. Nilai bisa diubah kapan saja.')}</p>
    </div>
  )
}
