import { useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { orderValues, otherRole, valueName } from '../../shared/names.ts'
import type { MemberFamily } from '../../shared/types.ts'
import { PageHead } from '../components/PageHead.tsx'
import { SavedField, SaveNote } from '../components/SavedField.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { Thread } from '../components/Thread.tsx'
import { useToast } from '../components/Toast.tsx'
import { ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { shrinkPicture } from '../lib/picture.ts'
import { useSaved } from '../lib/save.ts'

export function Vision() {
  const { t } = useLang()
  const family = useFamily()
  return <>
    <StepStrip current="vision" />
    <section className="page">
      <PageHead number="02" title={t('Family vision', 'Visi keluarga')} kicker={t('Optional · values → vision → missions', 'Opsional · nilai → visi → misi')}>
        {t('Where do we want this journey to take us? The vision is optional. When you write one, every mission points back to it.', 'Ke mana kita ingin perjalanan ini membawa kita? Visi bersifat opsional. Jika ditulis, setiap misi mengacu padanya.')}
      </PageHead>
      {family.values.length ? <VisionForm family={family} /> : <>
        <p>{t('Add your first family value, and this step opens.', 'Tambahkan nilai keluarga pertama Anda, lalu langkah ini terbuka.')}</p>
        <footer className="page-foot"><Link className="btn" to="/family">{t('Back to family setup', 'Kembali ke keluarga')}</Link></footer>
      </>}
    </section>
  </>
}

function VisionForm({ family }: { family: MemberFamily }) {
  const { t } = useLang()
  const { change, sync } = useMe()
  const toast = useToast()
  const navigate = useNavigate()
  const { visionDraft: vision, role } = family
  const save = (patch: object) => change('/family/vision', 'PATCH', patch)
  const failed = () => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))

  const wording = useSaved('statement', vision.statement, statement => save({ statement }))
  const written = Boolean(wording.text.trim())

  /** What was just clicked, until the server has it. */
  const [ids, setIds] = useState<string[] | null>(null)
  const [mark, setMark] = useState<boolean | null>(null)
  const turn = useRef(0)
  /** The wording on screen when the pointer went down. Leaving the text field can bring in the partner's newer one before the click counts. */
  const seen = useRef<string | null>(null)
  const valueIds = ids ?? vision.valueIds

  async function toggle(id: string) {
    const next = valueIds.includes(id) ? valueIds.filter(v => v !== id) : [...valueIds, id], mine = ++turn.current
    setIds(next)
    await save({ valueIds: next }).catch(failed)
    if (mine === turn.current) setIds(null)
  }
  async function agree(agreed: boolean) {
    const statement = (seen.current ?? wording.text).trim()
    seen.current = null
    setMark(agreed)
    try {
      // What was typed a moment ago has to arrive first. Then these words, and no others, are agreed to.
      await wording.flush()
      await change('/family/vision/agreement', 'POST', { agreed, statement })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'changed') {
        toast(t('The wording has just changed. Read it again, then agree.', 'Rumusannya baru saja berubah. Baca lagi, lalu setujui.'))
        await sync()
      } else failed()
    }
    setMark(null)
  }
  async function choosePicture(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const small = await shrinkPicture(file).catch(() => null)
    if (!small) { toast(t('That file could not be read as an image', 'Berkas itu tidak bisa dibaca sebagai gambar')); return }
    await change('/family/vision/image', 'PUT', small).catch(failed)
  }
  const skip = () => save({ skipped: true }).then(() => navigate('/missions'), failed)

  const other = otherRole(role), partner = family.members[other]
  return <>
    <div className="cols wide-left">
      <div className="col panel">
        <SavedField name="title" label={t('Vision title', 'Judul visi')} inputClass="big" maxLength={80} value={vision.title} placeholder={t('A short name for it', 'Nama singkat')} save={title => save({ title })} />
        <label className="field">
          <span>{t('Vision statement', 'Pernyataan visi')}</span>
          <textarea className="statement" rows={5} maxLength={600} value={wording.text} onFocus={wording.onFocus} onBlur={wording.onBlur} onChange={e => wording.onChange(e.target.value)}
            placeholder={t('Build a loving family that grows together, lives with purpose, contributes to others, and creates a meaningful legacy.', 'Membangun keluarga yang penuh kasih, bertumbuh bersama, hidup dengan tujuan, dan meninggalkan warisan yang bermakna.')} />
          <SaveNote state={wording.state} />
        </label>
        <SavedField name="horizonYear" label={t('Horizon year', 'Tahun cakrawala')} className="short" value={String(vision.horizonYear ?? '')} year={{ min: family.startingYear, max: 2150 }}
          placeholder={String(family.startingYear + 20)} save={year => save({ horizonYear: year ? Number(year) : null })}
          refused={t(`Choose a year from ${family.startingYear} to 2150.`, `Pilih tahun antara ${family.startingYear} dan 2150.`)} />
        <h2 className="sec">{t('Values this vision rests on', 'Nilai yang menopang visi ini')}</h2>
        <div className="tagrow">
          {orderValues(family.values).map(v => <button key={v.id} className={`tag ${valueIds.includes(v.id) ? 'on' : ''}`} aria-pressed={valueIds.includes(v.id)} onClick={() => toggle(v.id)}>{valueName(v, t)}</button>)}
        </div>
        <h2 className="sec">{t('Visual inspiration', 'Inspirasi visual')} <em>{t('optional', 'opsional')}</em></h2>
        {vision.image
          ? (
            <figure className="inspo">
              <img src={vision.image} alt={t('Visual inspiration for the family vision', 'Inspirasi visual untuk visi keluarga')} />
              <button className="link" onClick={() => change('/family/vision/image', 'DELETE').catch(failed)}>{t('Remove image', 'Hapus gambar')}</button>
            </figure>
          )
          : (
            <label className="file">
              <input type="file" accept="image/*" onChange={choosePicture} />
              <span>{t('Choose an image', 'Pilih gambar')}</span> <em>{t('A picture that feels like where you are heading. Only the two of you see it.', 'Gambar yang menggambarkan arah tujuan Anda. Hanya Anda berdua yang melihatnya.')}</em>
            </label>
          )}
      </div>
      <div className="col panel">
        <h2 className="sec">{t('Refine it together', 'Sempurnakan bersama')}</h2>
        <label className="check" onPointerDown={() => { seen.current = wording.text }} onKeyDown={() => { seen.current = null }}>
          <input type="checkbox" checked={mark ?? vision.agreed[role]} disabled={!written} onChange={e => agree(e.target.checked)} />{' '}
          {family.members[role]!.name}: {t('I agree with this wording', 'saya setuju dengan rumusan ini')}
        </label>
        {!partner
          ? <p className="quiet">{t('Your partner can agree once they have joined.', 'Pasangan Anda bisa menyetujui setelah bergabung.')}</p>
          : vision.agreed[other]
            ? <p className="ok-line"><i />{partner.name} {t('agrees with this wording.', 'setuju dengan rumusan ini.')}</p>
            : <p className="quiet">{partner.name} {t('has not agreed to this wording yet.', 'belum menyetujui rumusan ini.')}</p>}
        <h2 className="sec">{t('Discussion', 'Diskusi')}</h2>
        <Thread notes={vision.discussion} add={text => change('/family/vision/notes', 'POST', { text })} />
      </div>
    </div>
    <footer className="page-foot">
      {written
        ? <Link className="btn" to="/missions">{t('Continue to your missions', 'Lanjut ke misi Anda')}</Link>
        : <>
          <button className="btn" onClick={skip}>{t('Skip for now', 'Lewati dulu')}</button>
          <span className="why">{t('The vision is optional. You can write it later, once your missions show you where you are heading.', 'Visi bersifat opsional. Anda bisa menulisnya nanti, setelah misi menunjukkan arah Anda.')}</span>
        </>}
      <Link className="link" to="/family">{t('Back to family setup', 'Kembali ke keluarga')}</Link>
    </footer>
  </>
}
