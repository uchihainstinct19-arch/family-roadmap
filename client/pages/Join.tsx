import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Me } from '../../server/account.ts'
import type { InvitationView } from '../../server/invitations.ts'
import { familyName, otherRole } from '../../shared/names.ts'
import { categoryName, roleLabel } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { Avatar } from '../components/Avatar.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { FlagMark } from '../components/marks.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { SignInOptions } from '../components/SignInOptions.tsx'
import { useToast } from '../components/Toast.tsx'
import { api, ApiError } from '../lib/api.ts'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { useLoad } from '../lib/load.ts'
import { hasLogin, useMe } from '../lib/me.tsx'

/** Where a share link leads: who invites, what comes along, and accepting or declining. */
export function Join() {
  const { t } = useLang()
  const { me } = useMe()
  const token = useParams().token!
  const path = `/invitations/${encodeURIComponent(token)}`
  const { state, load } = useLoad<InvitationView>(path)
  // Kept here, so that looking at a changed invitation again does not empty it.
  const [name, setName] = useState<string | null>(null)

  const home = me?.family
    ? <Link className="btn" to="/">{t('Open the timeline', 'Buka linimasa')}</Link>
    : <Link className="btn" to="/gallery">{t('See the family gallery', 'Lihat galeri keluarga')}</Link>
  if (state === 'loading' || state === 'failed') return <LoadState state={state} retry={load} />
  if (state === 'missing') {
    return <Message title={t('This link does not lead anywhere', 'Tautan ini tidak mengarah ke mana pun')} foot={home}>
      {t('Part of it may be missing. Ask your partner to send it again.', 'Mungkin ada bagian yang hilang. Minta pasangan Anda mengirimnya lagi.')}
    </Message>
  }
  if (state.status === 'accepted') {
    return state.you === 'own'
      ? <Message title={t('You are already in', 'Anda sudah bergabung')} foot={home}>{t('This link has been used. Both partners are in the family workspace.', 'Tautan ini sudah dipakai. Kedua pasangan sudah berada di ruang keluarga.')}</Message>
      : <Message title={t('This link has been used', 'Tautan ini sudah dipakai')} foot={home}>{t('A share link works once. If you joined with it yourself, open the family with your login or in the browser you used.', 'Tautan undangan hanya bisa dipakai sekali. Jika Anda sendiri yang memakainya, buka keluarga Anda dengan login atau di peramban yang tadi dipakai.')}</Message>
  }
  if (state.status !== 'pending') {
    return <Message title={t('This link is no longer valid', 'Tautan ini sudah tidak berlaku')} foot={home}>
      {t('It expired or was revoked. Ask your partner to share a new one.', 'Tautan kedaluwarsa atau dibatalkan. Minta pasangan Anda membagikan yang baru.')}
    </Message>
  }
  if (state.you === 'own') {
    return <Message title={t('Your share link', 'Tautan undangan Anda')} foot={<Link className="btn" to="/family">{t('Back to family setup', 'Kembali ke keluarga')}</Link>}>
      {t('This is your own link. Send it to your partner.', 'Ini tautan Anda sendiri. Kirimkan kepada pasangan Anda.')}
    </Message>
  }
  if (state.you === 'partnered') {
    const partner = me?.family && me.family.members[otherRole(me.family.role)]?.name
    return <Message title={t('You already have a family here', 'Anda sudah punya keluarga di sini')} foot={home}>
      {t(`You already share a family with ${partner}. One person can be in one family only.`, `Anda sudah berbagi keluarga dengan ${partner}. Satu orang hanya bisa berada di satu keluarga.`)}
    </Message>
  }
  return <Invited invitation={state} path={path} name={name ?? state.suggestedName} setName={setName} reload={load} />
}

function Message({ title, children, foot }: { title: string; children: ReactNode; foot: ReactNode }) {
  const { t } = useLang()
  return (
    <section className="page join">
      <PageHead title={title} kicker={t('Share link', 'Tautan undangan')}>{children}</PageHead>
      <footer className="page-foot">{foot}</footer>
    </section>
  )
}

function Invited({ invitation: inv, path, name, setName, reload }: {
  invitation: Extract<InvitationView, { status: 'pending' }>; path: string; name: string; setName(name: string): void; reload(): void
}) {
  const { t, date } = useLang()
  const { me, config, refresh } = useMe()
  const toast = useToast()
  const navigate = useNavigate()
  const [known, setKnown] = useState(false)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const visitor = inv.you === 'visitor', solo = inv.you === 'solo'
  const role = roleLabel(inv.role, t).toLowerCase(), theirs = familyName(inv.familyName, t)
  const mine = me?.family ? familyName(me.family.name, t) : ''

  function explain(e: unknown) {
    const { status, code, field } = e instanceof ApiError ? e : { status: (e as { status?: number }).status, code: '', field: '' }
    if (field === 'name') return setError(t('Type your name to join.', 'Tulis nama Anda untuk bergabung.'))
    if (status === 429) return setError(t('Too many tries. Wait a few minutes, then try again.', 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.'))
    if (code === 'changed') toast(t('The invitation has just changed. Look at it again.', 'Undangannya baru saja berubah. Lihat lagi.'))
    // Used, revoked or declined meanwhile, or this person is someone else now: the page says which.
    if (status === 409 || status === 404) return reload()
    setError(t('That did not work. Check your connection and try again.', 'Tidak berhasil. Periksa koneksi Anda dan coba lagi.'))
  }
  async function join(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) { setError(t('Type your name to join.', 'Tulis nama Anda untuk bergabung.')); return }
    setBusy(true)
    setError('')
    try {
      if (!await api<Me | null>('/me')) {
        const { error } = await authClient.signIn.anonymous()
        if (error) throw error
      }
      await api(`${path}/accept`, 'POST', { name, role: inv.role })
      await refresh().catch(() => {}) // they are in; the next page offers to try again
      navigate('/family')
      toast(t(`You are in. ${inv.inviter} has been notified.`, `Anda sudah bergabung. ${inv.inviter} sudah diberi tahu.`))
    } catch (e) {
      setBusy(false)
      explain(e)
    }
  }
  async function decline() {
    if (busy) return
    setBusy(true)
    try {
      await api(`${path}/decline`, 'POST')
      navigate(me?.family ? '/' : '/gallery')
      toast(t('Invitation declined', 'Undangan ditolak'))
    } catch (e) {
      setBusy(false)
      explain(e)
    }
  }
  async function signedIn() {
    await refresh().catch(() => {})
    reload()
  }

  return (
    <section className="page join">
      <PageHead title={t('You are invited', 'Anda diundang')} kicker={`${t('Share link · expires', 'Tautan undangan · berakhir')} ${date(inv.expiresAt)}`}>
        {t(`${inv.inviter} invited you to join ${theirs} as the ${role}.`, `${inv.inviter} mengundang Anda bergabung dengan ${theirs} sebagai ${role}.`)}
      </PageHead>
      <div className="join-duo"><Avatar role={inv.inviterRole} size="lg" label="" /><span>&amp;</span><Avatar role={inv.role} size="lg" label="" /></div>
      {visitor && hasLogin(config) && (
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={!known} onClick={() => setKnown(false)}>{t('I am new here', 'Saya baru di sini')}</button>
          <button role="tab" aria-selected={known} onClick={() => setKnown(true)}>{t('I already have a profile', 'Saya sudah punya profil')}</button>
        </div>
      )}
      {visitor && known ? (
        <div className="panel join-panel">
          <p>{t('Open your profile with the login you kept it with. Your missions come with you.', 'Buka profil Anda dengan login yang Anda pakai untuk menyimpannya. Misi Anda ikut bersama Anda.')}</p>
          <SignInOptions onDone={signedIn} returnTo={location.pathname} />
        </div>
      ) : (
        <form onSubmit={join} noValidate>
          <div className="panel join-panel">
            <label className="field">
              <span>{t('Your name', 'Nama Anda')}</span>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={30} autoComplete="given-name" />
            </label>
            {inv.brings.length > 0 ? <>
              <p className="cap">{t('These missions come with you', 'Misi ini ikut bersama Anda')}</p>
              <ul className="mlist">
                {inv.brings.map((m, i) => (
                  <li className="mrow" key={i}>
                    <span className="mrow-main">
                      <span className="mrow-title">{m.title || t('Untitled mission', 'Misi tanpa judul')}</span>
                      <span className="mrow-meta"><FlagMark flag={m.flag} /><span>{categoryName(m.category, t)}</span><span className="dur">{duration(m.years, t)}</span></span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="quiet">{t(`They are added to the family as they are, and ${inv.inviter} can read them from then on.`, `Semuanya masuk ke keluarga apa adanya, dan ${inv.inviter} bisa membacanya sejak saat itu.`)}</p>
            </> : <p className="quiet">{t('You join with an empty profile and write your missions inside the family. Your drafts stay private until you submit them.', 'Anda bergabung dengan profil kosong dan menulis misi di dalam keluarga. Draf Anda tetap pribadi sampai dikirim.')}</p>}
            {solo && <>
              <p className="warn-line">{t('Your own family closes for good, with its vision, notes and values.', 'Keluarga Anda sendiri ditutup selamanya, beserta visi, catatan, dan nilainya.')}</p>
              <label className="check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> {inv.brings.length
                ? t(`Close ${mine} and bring my missions along`, `Tutup ${mine} dan bawa misi saya`)
                : t(`Close ${mine}`, `Tutup ${mine}`)}</label>
            </>}
            {error && <p className="warn-line" role="alert">{error}</p>}
          </div>
          <footer className="page-foot">
            <button className="btn" disabled={busy || (solo && !sure)}>{t('Join the family', 'Bergabung dengan keluarga')}</button>
            <button type="button" className="link" disabled={busy} onClick={decline}>{t('Decline', 'Tolak')}</button>
          </footer>
        </form>
      )}
    </section>
  )
}
