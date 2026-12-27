import { createContext, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import type { Me } from '../../server/account.ts'
import type { Role } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { api, ApiError } from '../lib/api.ts'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { hasLogin, useMe } from '../lib/me.tsx'
import { flushAll, missionHolding } from '../lib/save.ts'
import { Avatar } from './Avatar.tsx'
import { SignInOptions } from './SignInOptions.tsx'
import { useToast } from './Toast.tsx'

/** A family whose roadmap the new one starts with. */
type Source = { id: string; name: string; missions: boolean }
type StartValue = {
  open(copy?: Source): void
  /** Reads who is here after a login, and takes them where they belong. */
  arrive(): Promise<void>
}
const StartContext = createContext<StartValue | null>(null)
export function useStartDialog(): StartValue {
  const v = useContext(StartContext)
  if (!v) throw new Error('useStartDialog needs StartDialogProvider')
  return v
}

/** Takes someone who just signed in to their family. Says where to find what they wrote before that. */
export function useLanding() {
  const { t } = useLang()
  const navigate = useNavigate()
  const toast = useToast()
  return (me: Me) => {
    if (me.otherStart) { navigate('/other-start'); return }
    if (!me.own.missions.length) { navigate('/'); return }
    navigate('/missions')
    toast(t('This login already has a family. Your missions are set aside there, for you to add or delete.', 'Login ini sudah punya keluarga. Misi Anda disisihkan di sana, untuk Anda tambahkan atau hapus.'))
  }
}

export function StartDialogProvider({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const { refresh } = useMe()
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const { pathname } = useLocation()
  const land = useLanding()
  const [open, setOpen] = useState(false)
  const [copy, setCopy] = useState<Source | null>(null)

  async function arrive() {
    try {
      const me = await refresh()
      if (me?.family) { setOpen(false); land(me); return }
      if (!me?.own.missions.length && !me?.own.values.length) { setOpen(true); return }
      setOpen(false)
      navigate('/')
    } catch {
      // Signed in, but nothing more is known yet. Home offers to try again.
      setOpen(false)
      navigate('/')
    }
  }

  // Google and Facebook send people back to an address with ?login=.
  const login = params.get('login'), reason = params.get('error')
  useEffect(() => {
    if (!login) return
    setParams({}, { replace: true })
    // The join page already knows who is here now, and goes on from there.
    if (login === 'done') { if (!pathname.startsWith('/join/')) arrive() }
    else toast(reason === 'partners_login'
      ? t('That login belongs to your partner. Use one of your own.', 'Login itu milik pasangan Anda. Pakai login Anda sendiri.')
      : reason === 'account_not_linked'
      ? t('This email already has a login here. Use the emailed code, or the login you used first.', 'Email ini sudah punya login di sini. Pakai kode lewat email, atau login yang pertama Anda pakai.')
      : t('That login did not work. Try again.', 'Login itu tidak berhasil. Coba lagi.'))
  }, [login])

  const value = useMemo<StartValue>(() => ({ open(copy) { setCopy(copy ?? null); setOpen(true) }, arrive }), [refresh, navigate])
  return (
    <StartContext value={value}>
      {children}
      {open && <StartDialog copy={copy} forgetCopy={() => setCopy(null)} onClose={() => setOpen(false)} />}
    </StartContext>
  )
}

function StartDialog({ copy, forgetCopy, onClose }: { copy: Source | null; forgetCopy(): void; onClose(): void }) {
  const { t, lang } = useLang()
  const { me, config, refresh } = useMe()
  const { arrive } = useStartDialog()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('wife')
  const [signingIn, setSigningIn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<'name' | 'busy' | 'gone' | 'failed' | 'unsaved' | null>(null)
  const [holding, setHolding] = useState('')
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal() }, [])
  const signedIn = me && !me.anonymous
  const wrote = Boolean(me && me.own.missions.length + me.own.values.length)

  /** Asked again rather than remembered: an earlier try, or another tab, may have signed in already. */
  async function haveAccount() {
    if (await api<Me | null>('/me')) return
    const { error } = await authClient.signIn.anonymous()
    if (error) throw error
  }
  const explain = (e: unknown) => ((e as { status?: number }).status === 429 ? 'busy' : 'failed')
  async function onlyMissions() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await haveAccount()
      await refresh().catch(() => {})
      onClose()
      navigate('/')
    } catch (e) {
      setError(explain(e))
      setBusy(false)
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) {
      setError('name')
      field.current!.focus()
      return
    }
    setBusy(true)
    setError(null)
    try {
      // What was just written has to arrive first, or it would stay behind.
      const unsaved = await flushAll(), held = me && missionHolding(me.own.missions, unsaved)
      if (held) {
        setHolding(held.title || t('Untitled mission', 'Misi tanpa judul'))
        setError('unsaved')
        setBusy(false)
        return
      }
      if (unsaved.some(f => !f.held)) throw new Error('not saved yet')
      await haveAccount()
      await api('/families', 'POST', { name, role, ...(copy && { from: copy.id, language: lang }) })
      await refresh().catch(() => {}) // the family exists; the next page offers to try again
      onClose()
      navigate('/family')
    } catch (e) {
      const nameRefused = e instanceof ApiError && e.field === 'name', gone = e instanceof ApiError && e.code === 'source_gone'
      if (gone) forgetCopy()
      setError(nameRefused ? 'name' : gone ? 'gone' : explain(e))
      setBusy(false)
      if (nameRefused) field.current!.focus()
    }
  }

  return (
    <dialog ref={dialog} className="modal-box small" aria-labelledby="start-title" onClose={onClose}>
      <p className="kicker">{t('Let’s start yours', 'Ayo mulai milik Anda')}</p>
      {signingIn && !signedIn ? <>
        <h2 id="start-title">{t('Open your family roadmap', 'Buka peta jalan keluarga Anda')}</h2>
        <p>{t('Use the login you kept your roadmap with.', 'Pakai login yang Anda gunakan untuk menyimpan peta jalan.')}</p>
        <SignInOptions onDone={arrive} />
        <p className="btnrow"><button className="link" onClick={() => setSigningIn(false)}>{t('Start a new one instead', 'Mulai yang baru saja')}</button></p>
      </> : <>
        <h2 id="start-title">{t('Start your family roadmap', 'Mulai peta jalan keluarga Anda')}</h2>
        {signedIn && <p>{t('There is no family on this login yet. Start one here.', 'Belum ada keluarga pada login ini. Mulai di sini.')}</p>}
        {wrote && <p>{t('Your missions and values come along. The missions stay private until you submit them.', 'Misi dan nilai Anda ikut serta. Misinya tetap pribadi sampai Anda mengirimnya.')}</p>}
        {copy && <p>{copy.missions
          ? t(`You start with the values, vision and missions of ${copy.name}, and change them as you like. The missions become your private drafts.`, `Anda mulai dengan nilai, visi, dan misi ${copy.name}, lalu mengubahnya sesuka Anda. Misinya menjadi draf pribadi Anda.`)
          : t(`You start with the values and vision of ${copy.name}, and change them as you like.`, `Anda mulai dengan nilai dan visi ${copy.name}, lalu mengubahnya sesuka Anda.`)}</p>}
        <form onSubmit={create} noValidate>
          <label className="field">
            <span>{t('Your name', 'Nama Anda')}</span>
            <input
              ref={field} value={name} onChange={e => setName(e.target.value)} autoFocus autoComplete="given-name" maxLength={30}
              placeholder={t('First name is enough', 'Nama depan saja cukup')} aria-invalid={error === 'name'} aria-describedby={error === 'name' ? 'name-error' : undefined}
            />
          </label>
          {error === 'name' && <p className="warn-line" id="name-error" role="alert">{t('Type your name to begin.', 'Tulis nama Anda untuk memulai.')}</p>}
          <fieldset className="field">
            <legend>{t('I am the', 'Saya adalah')}</legend>
            <div className="reg-roles">
              {(['wife', 'husband'] as const).map(r => (
                <label key={r} className={`reg-role ${role === r ? 'on' : ''}`}>
                  <input className="sr" type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
                  <Avatar role={r} size="lg" label="" /><b>{roleLabel(r, t)}</b>
                </label>
              ))}
            </div>
          </fieldset>
          <p>{t('Your family appears in the gallery. You can hide it at any time.', 'Keluarga Anda tampil di galeri. Anda bisa menyembunyikannya kapan saja.')}</p>
          {error === 'busy' && <p className="warn-line" role="alert">{t('Too many families were started from this connection. Wait ten minutes, then try again.', 'Terlalu banyak keluarga dimulai dari koneksi ini. Tunggu sepuluh menit, lalu coba lagi.')}</p>}
          {error === 'gone' && <p className="warn-line" role="alert">{t('That roadmap is no longer shown, so it cannot be copied. You can still start an empty one.', 'Peta jalan itu tidak ditampilkan lagi, jadi tidak bisa disalin. Anda tetap bisa memulai yang kosong.')}</p>}
          {error === 'unsaved' && <p className="warn-line" role="alert">{t(`Something in your mission “${holding}” is not saved. Open it, look for the note, then start your family.`, `Ada yang belum tersimpan di misi Anda “${holding}”. Buka misinya, cari catatannya, lalu mulai keluarga Anda.`)}</p>}
          {error === 'failed' && <p className="warn-line" role="alert">{t('Your family could not be created. Check your connection and try again.', 'Keluarga Anda belum bisa dibuat. Periksa koneksi Anda dan coba lagi.')}</p>}
          <p className="btnrow">
            <button className="btn" disabled={busy}>{t('Create my family', 'Buat keluarga saya')}</button>
            <button type="button" className="link" onClick={() => dialog.current!.close()}>{t('Keep looking around', 'Lihat-lihat dulu')}</button>
          </p>
          {!me && !copy && <p className="btnrow"><button type="button" className="link" disabled={busy} onClick={onlyMissions}>{t('Only my own missions for now', 'Hanya misi saya sendiri dahulu')}</button></p>}
          {hasLogin(config) && !signedIn && <p className="btnrow"><button type="button" className="link" onClick={() => setSigningIn(true)}>{t('I already have one', 'Saya sudah punya')}</button></p>}
        </form>
      </>}
    </dialog>
  )
}
