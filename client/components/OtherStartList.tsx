import { useState } from 'react'
import { valueName } from '../../shared/names.ts'
import type { PublicValue } from '../../shared/types.ts'
import { categoryName } from '../../shared/vocabulary.ts'
import { duration } from '../../shared/years.ts'
import { api, ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { FlagMark } from './marks.tsx'
import { useToast } from './Toast.tsx'

/** Missions written before signing in to a login that already had a family. Nobody else sees them, and they count for nothing until added. */
export function OtherStartList({ closed, submitted }: { closed: boolean; submitted: boolean }) {
  const { t } = useLang()
  const { me, sync, change } = useMe()
  const toast = useToast()
  const [sure, setSure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const missions = me?.own.missions ?? []
  if (!missions.length) return null

  async function run(work: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    try {
      await work()
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) sync()
      toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
    }
    setBusy(false)
  }
  const add = (id: string) => run(async () => {
    const { left } = await api<{ left: Pick<PublicValue, 'presetKey' | 'name'>[] }>(`/missions/${id}/adopt`, 'POST')
    await sync()
    const names = left.map(v => valueName(v, t)).join(', ')
    toast(!names ? t('Added to your drafts', 'Ditambahkan ke draf Anda')
      : left.length === 1 ? t(`Added to your drafts. Your family does not have the value ${names}, so it was left off.`, `Ditambahkan ke draf Anda. Keluarga Anda tidak punya nilai ${names}, jadi nilai itu dilepas.`)
        : t(`Added to your drafts. Your family does not have the values ${names}, so they were left off.`, `Ditambahkan ke draf Anda. Keluarga Anda tidak punya nilai ${names}, jadi nilai-nilai itu dilepas.`))
  })
  return (
    <section aria-labelledby="other-start">
      <div className="sec-row"><h2 className="sec" id="other-start">{t('From your other start', 'Dari awal Anda yang lain')}</h2></div>
      <p className="quiet">{submitted ? t('Reopen your missions to add one of these.', 'Buka kembali misi Anda untuk menambahkan salah satunya.')
        : t('You wrote these before signing in. Only you can see them. Add them to your drafts, or delete them.', 'Anda menulis ini sebelum masuk. Hanya Anda yang bisa melihatnya. Tambahkan ke draf Anda, atau hapus.')}</p>
      <ul className="mlist">
        {missions.map(m => {
          const title = m.title || t('Untitled mission', 'Misi tanpa judul')
          return (
            <li key={m.id} className="mrow aside">
              <span className="mrow-main">
                <span className="mrow-title">{title}</span>
                <span className="mrow-meta"><FlagMark flag={m.flag} /><span>{categoryName(m.category, t)}</span><span className="dur">{duration(m.years, t)}</span></span>
                {m.description && <span className="quiet">{m.description}</span>}
              </span>
              <span className="btnrow" role="group" aria-label={title}>
                <button className="btn ghost sm" disabled={busy || closed || submitted} onClick={() => add(m.id)}>{t('Add', 'Tambahkan')}</button>
                <button className="link danger" disabled={busy} onClick={() => { if (sure === m.id) run(() => change(`/missions/${m.id}`, 'DELETE')); else setSure(m.id) }}>
                  {sure === m.id ? t('Delete for good?', 'Hapus permanen?') : t('Delete', 'Hapus')}
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
