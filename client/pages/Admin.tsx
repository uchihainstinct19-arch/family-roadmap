import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { Counted, Insight } from '../../server/insight.ts'
import { exampleFamilies } from '../../shared/examples.ts'
import { familyName } from '../../shared/names.ts'
import { LangSwitch } from '../components/LangSwitch.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { ThemeMenu } from '../components/ThemeMenu.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { NotFound } from './NotFound.tsx'

const PERIODS = [7, 30, 90]

/** For whoever runs the server. Shows how the site is used, never by whom. */
export default function Admin() {
  const { t } = useLang()
  const [days, setDays] = useState(30)
  const [state, setState] = useState<Insight | 'loading' | 'out' | 'missing' | 'failed'>('loading')
  const load = useCallback(() => {
    let current = true
    api<Insight>(`/admin/insight?days=${days}`).then(i => { if (current) setState(i) }, (e: ApiError) => {
      if (current) setState(e.status === 401 ? 'out' : e.status === 404 ? 'missing' : 'failed')
    })
    return () => { current = false }
  }, [days])
  useEffect(load, [load])
  const inside = typeof state === 'object'
  return <>
    <header className="top">
      <b>Admin</b>
      <div className="top-right">
        <ThemeMenu /><LangSwitch />
        {inside && <button className="btn ghost sm" onClick={() => api('/admin/logout', 'POST').then(() => setState('out'), () => setState('failed'))}>{t('Sign out', 'Keluar')}</button>}
      </div>
    </header>
    <main id="view" className="view canvas" tabIndex={-1}>
      {state === 'out' ? <Login onDone={load} /> : state === 'missing' ? <NotFound /> : typeof state === 'string' ? <LoadState state={state} retry={load} /> : (
        <section className="page insight">
          <PageHead title={t('Insight', 'Wawasan')}>{t('How the site is used, never by whom. Days are in UTC.', 'Bagaimana situs dipakai, tanpa siapa yang memakainya. Hari dihitung dalam UTC.')}</PageHead>
          <div className="seg" role="group" aria-label={t('Period', 'Rentang waktu')}>
            {PERIODS.map(d => <button key={d} aria-pressed={d === days} onClick={() => setDays(d)}>{d} {t('days', 'hari')}</button>)}
          </div>
          <Numbers insight={state} />
        </section>
      )}
    </main>
  </>
}

function Login({ onDone }: { onDone(): void }) {
  const { t } = useLang()
  const [error, setError] = useState<'wrong' | 'many' | 'failed' | null>(null), [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/login', 'POST', Object.fromEntries(new FormData(e.currentTarget)))
      onDone()
    } catch (e) {
      const { status } = e as ApiError
      setError(status === 401 ? 'wrong' : status === 429 ? 'many' : 'failed')
      setBusy(false)
    }
  }
  return (
    <section className="page admin-login">
      <PageHead title={t('Admin', 'Admin')} />
      <form className="panel" onSubmit={submit}>
        <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label className="field"><span>{t('Password', 'Kata sandi')}</span><input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="warn-line" role="alert">{{
          wrong: t('That email or password is not right.', 'Email atau kata sandi salah.'),
          many: t('Too many tries. Wait 15 minutes.', 'Terlalu banyak percobaan. Tunggu 15 menit.'),
          failed: t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'),
        }[error]}</p>}
        <button className="btn" disabled={busy}>{t('Sign in', 'Masuk')}</button>
      </form>
    </section>
  )
}

const sum = (list: { visitors: number }[]) => list.reduce((n, d) => n + d.visitors, 0)

function Numbers({ insight: { days, sources, opened, copied, recent, totals } }: { insight: Insight }) {
  const { t, ago } = useLang()
  const happened = {
    started: t('A family was started', 'Sebuah keluarga dimulai'), joined: t('A partner joined', 'Seorang pasangan bergabung'),
    published: t('A roadmap was published', 'Sebuah peta jalan diterbitkan'), copied: t('A roadmap was copied', 'Sebuah peta jalan disalin'),
  }
  const name = (c: Counted) => c.name ? familyName(c.name, t) : c.id ? exampleFamilies(t).filter(f => f.id === c.id).map(f => `${familyName(f.name, t)} (${t('example', 'contoh')})`)[0] ?? c.id : t('Hidden or deleted families', 'Keluarga tersembunyi atau terhapus')
  const families = (list: Counted[]) => list.map(c => ({ key: c.id ?? '', name: name(c), to: c.id && `/f/${c.id}`, count: c.count }))
  return <>
    <div className="stats four">
      {([
        [days.at(-1)!.visitors, t('visitors today', 'pengunjung hari ini')], [totals.families, t('families', 'keluarga')],
        [totals.couples, t('with both partners', 'dengan kedua pasangan')], [totals.published, t('published roadmaps', 'peta jalan terbit')],
      ] as const).map(([n, label]) => <div key={label} className="tile"><strong>{n}</strong><span>{label}</span></div>)}
    </div>
    <Trend days={days} />
    <div className="cols">
      <div className="col">
        <Ranking title={t('Where visitors came from', 'Asal pengunjung')} unit={t('Visitors', 'Pengunjung')} rows={sources.map(s => ({ key: s.name, name: s.name || t('Direct or unknown', 'Langsung atau tidak diketahui'), count: s.visitors }))} />
        <Ranking title={t('Opened most', 'Paling sering dibuka')} unit={t('Visitors', 'Pengunjung')} rows={families(opened)} />
      </div>
      <div className="col">
        <Ranking title={t('Copied most', 'Paling sering disalin')} unit={t('Copies', 'Salinan')} rows={families(copied)} />
        <section className="panel">
          <h2 className="sec">{t('Recent activity', 'Aktivitas terbaru')}</h2>
          {recent.length ? <ul className="happened">{recent.map((r, i) => (
            <li key={i}><span>{happened[r.type]}</span><time dateTime={r.at}>{Date.now() - Date.parse(r.at) < 3_600_000 ? t('this hour', 'jam ini') : ago(r.at)}</time></li>
          ))}</ul> : <Nothing />}
        </section>
      </div>
    </div>
  </>
}

const Nothing = () => <p className="quiet">{useLang().t('Nothing in this period yet.', 'Belum ada apa pun dalam rentang ini.')}</p>

function Ranking({ title, unit, rows }: { title: string; unit: string; rows: { key: string; name: string; to?: string | null; count: number }[] }) {
  const { t } = useLang(), most = Math.max(...rows.map(r => r.count))
  return (
    <section className="panel">
      <h2 className="sec">{title}</h2>
      {rows.length ? (
        <table className="ranking">
          <thead className="sr"><tr><th>{t('Name', 'Nama')}</th><th>{unit}</th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.key}><td>{r.to ? <Link className="link" to={r.to}>{r.name}</Link> : r.name}<span className="bar" aria-hidden="true"><i style={{ width: `${r.count / most * 100}%` }} /></span></td><td>{r.count}</td></tr>
          ))}</tbody>
        </table>
      ) : <Nothing />}
    </section>
  )
}

/** The next round number that can be halved: 2, 4, 10, 20, 40, 100 and so on. */
function roundUp(n: number) {
  for (let p = 1; ; p *= 10) for (const m of [2, 4, 10]) if (m * p >= n) return m * p
}

function Trend({ days }: { days: Insight['days'] }) {
  const { t, lang } = useLang(), top = roundUp(Math.max(...days.map(d => d.visitors)))
  const day = (iso: string) => new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return (
    <section className="panel trend">
      <h2 className="sec">{t('Unique visitors per day', 'Pengunjung unik per hari')}</h2>
      <p className="quiet">{t(`${sum(days)} in ${days.length} days, where someone who returns on another day counts again.`, `${sum(days)} dalam ${days.length} hari; yang kembali di hari lain dihitung lagi.`)}</p>
      <div className="trend-plot" aria-hidden="true">
        {[top, top / 2, 0].map(n => <span key={n} className="trend-tick" style={{ bottom: `${n / top * 100}%` }}>{n}</span>)}
        <ol>{days.map(d => <li key={d.day}><i style={{ height: `${d.visitors / top * 100}%` }} /><b>{day(d.day)}<br />{d.visitors} {t(d.visitors === 1 ? 'visitor' : 'visitors', 'pengunjung')}</b></li>)}</ol>
      </div>
      <p className="trend-days" aria-hidden="true"><span>{day(days[0].day)}</span><span>{day(days[Math.floor(days.length / 2)].day)}</span><span>{day(days.at(-1)!.day)}</span></p>
      <details>
        <summary>{t('Show as a table', 'Tampilkan sebagai tabel')}</summary>
        <table className="ranking">
          <thead><tr><th>{t('Day', 'Hari')}</th><th>{t('Visitors', 'Pengunjung')}</th></tr></thead>
          <tbody>{days.toReversed().map(d => <tr key={d.day}><td>{day(d.day)}</td><td>{d.visitors}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  )
}
