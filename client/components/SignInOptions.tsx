import { useState, type FormEvent } from 'react'
import { authClient } from '../lib/auth.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'

type Failure = { code?: string; status: number }

/** Google, Facebook and an emailed code, whichever this server is set up for. Google and Facebook come back to `returnTo`. */
export function SignInOptions({ onDone, returnTo = '/gallery' }: { onDone(): Promise<void>; returnTo?: string }) {
  const { t, lang } = useLang()
  const { config } = useMe()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function explain(e: Failure) {
    if (e.code === 'INVALID_OTP' || e.code === 'OTP_EXPIRED') return t('That code is not right. Check it, or send a new one.', 'Kode itu tidak cocok. Periksa lagi, atau kirim kode baru.')
    if (e.code === 'TOO_MANY_ATTEMPTS') return t('Too many tries with that code. Send a new one.', 'Terlalu banyak percobaan dengan kode itu. Kirim kode baru.')
    if (e.code === 'MAIL_FAILED') return t('The email could not be sent. Try again in a few minutes.', 'Email tidak bisa dikirim. Coba lagi beberapa menit lagi.')
    if (e.code === 'PARTNERS_LOGIN') return t('That login belongs to your partner. Use one of your own.', 'Login itu milik pasangan Anda. Pakai login Anda sendiri.')
    if (e.status === 429) return t('Too many tries. Wait a few minutes, then try again.', 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.')
    if (e.code === 'INVALID_EMAIL') return t('Check the email address.', 'Periksa alamat emailnya.')
    return t('That did not work. Check your connection and try again.', 'Tidak berhasil. Periksa koneksi Anda dan coba lagi.')
  }
  /** Runs one step, shows what went wrong, and says whether it worked. */
  async function attempt(step: () => Promise<{ error: Failure | null }>): Promise<boolean> {
    setBusy(true)
    setError('')
    const { error } = await step().catch(() => ({ error: { status: 0 } as Failure }))
    setBusy(false)
    if (error) setError(explain(error))
    return !error
  }

  const social = (provider: 'google' | 'facebook') =>
    attempt(() => authClient.signIn.social({ provider, callbackURL: `${returnTo}?login=done`, errorCallbackURL: `${returnTo}?login=failed` }))

  async function send() {
    const address = email.trim().toLowerCase()
    if (await attempt(() => authClient.emailOtp.sendVerificationOtp({ email: address, type: 'sign-in' }, { headers: { 'x-lang': lang } }))) {
      setSentTo(address)
      setCode('')
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!sentTo) return send()
    if (await attempt(() => authClient.signIn.emailOtp({ email: sentTo, otp: code.replace(/\s/g, '') }))) {
      setBusy(true)
      await onDone()
      setBusy(false)
    }
  }

  return (
    <div className="signin">
      {(config.google || config.facebook) && !sentTo && (
        <p className="btnrow">
          {config.google && <button type="button" className="btn ghost" disabled={busy} onClick={() => social('google')}>{t('Continue with Google', 'Lanjut dengan Google')}</button>}
          {config.facebook && <button type="button" className="btn ghost" disabled={busy} onClick={() => social('facebook')}>{t('Continue with Facebook', 'Lanjut dengan Facebook')}</button>}
        </p>
      )}
      {config.email && (
        <form onSubmit={submit}>
          {sentTo ? <>
            <p className="quiet">{t(`We sent a code to ${sentTo}. It works for 10 minutes.`, `Kami mengirim kode ke ${sentTo}. Berlaku 10 menit.`)}</p>
            <label className="field">
              <span>{t('Six-digit code', 'Kode enam angka')}</span>
              <input className="big" value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus />
            </label>
          </> : (
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
            </label>
          )}
          {error && <p className="warn-line" role="alert">{error}</p>}
          <p className="btnrow">
            <button className="btn" disabled={busy}>{sentTo ? t('Continue', 'Lanjut') : t('Send me a code', 'Kirimi saya kode')}</button>
            {sentTo && <>
              <button type="button" className="link" disabled={busy} onClick={send}>{t('Send a new code', 'Kirim kode baru')}</button>
              <button type="button" className="link" disabled={busy} onClick={() => { setSentTo(null); setError('') }}>{t('Use another email', 'Pakai email lain')}</button>
            </>}
          </p>
        </form>
      )}
      {!config.email && error && <p className="warn-line" role="alert">{error}</p>}
    </div>
  )
}
