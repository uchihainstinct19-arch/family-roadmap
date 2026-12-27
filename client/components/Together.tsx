import { useState } from 'react'
import { boardOf } from '../../shared/desk.ts'
import type { MemberFamily, WrittenMission } from '../../shared/types.ts'
import { COLUMNS, columnInfo, statusLabel } from '../../shared/vocabulary.ts'
import { ApiError } from '../lib/api.ts'
import { useLang } from '../lib/lang.tsx'
import { useMe } from '../lib/me.tsx'
import { Confirm } from './Confirm.tsx'
import { Thread } from './Thread.tsx'
import { useToast } from './Toast.tsx'

/** Changes one mission on the board or the plan. */
export function useBoard() {
  const { t } = useLang(), { change } = useMe(), toast = useToast()
  return (id: string, patch: object) => change(`/family/review/missions/${id}`, 'PATCH', patch).catch(e => {
    toast(e instanceof ApiError && e.code === 'circle' ? t('Those two would wait for each other. Choose another one.', 'Keduanya akan saling menunggu. Pilih yang lain.') : t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.'))
    return false
  })
}

/** What the two of them decide about a mission: its priority, its place on the plan, and what they say about it. Everything dragging does can be done here. */
export function Together({ mission: m, family }: { mission: WrittenMission; family: MemberFamily }) {
  const { t } = useLang(), { change } = useMe(), toast = useToast(), save = useBoard()
  const all = boardOf(family), others = all.filter(x => x.id !== m.id), column = all.filter(x => x.column === m.column), at = column.findIndex(x => x.id === m.id)
  const [other, setOther] = useState(''), [asking, setAsking] = useState(false)
  const title = (x: { title: string }) => x.title || t('Untitled mission', 'Misi tanpa judul')
  const partner = others.find(x => x.id === other)
  const combine = () => change(`/family/review/missions/${m.id}/combine`, 'POST', { with: other })
    .then(() => { setOther(''); toast(t('Now it is one shared mission', 'Sekarang menjadi satu misi bersama')) }, () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')))

  return <>
    <h3 className="sec">{t('Priority', 'Prioritas')}</h3>
    <div className="seg" role="group" aria-label={t('Priority', 'Prioritas')}>
      {COLUMNS.map(c => <button key={c} aria-pressed={m.column === c} onClick={() => save(m.id, { column: c, before: null })}>{columnInfo(c, t).title}</button>)}
    </div>
    <p className="btnrow">
      <button className="key sm" disabled={at < 1} onClick={() => save(m.id, { before: column[at - 1].id })}>{t('Move earlier', 'Naikkan')}</button>
      <button className="key sm" disabled={at === column.length - 1} onClick={() => save(m.id, { before: column[at + 2]?.id ?? null })}>{t('Move later', 'Turunkan')}</button>
    </p>

    <h3 className="sec">{t('On the plan', 'Dalam rencana')}</h3>
    <label className="check"><input type="checkbox" checked={m.planned} onChange={e => save(m.id, { planned: e.target.checked })} /> {t('Put it on the yearly plan', 'Masukkan ke rencana tahunan')}</label>
    <label className="check"><input type="checkbox" checked={m.shared} onChange={e => save(m.id, { shared: e.target.checked })} /> {t('A shared mission of you both', 'Misi bersama Anda berdua')}</label>
    <div className="frow two gap-top">
      <label className="field"><span>Status</span>
        <select value={m.status} onChange={e => save(m.id, { status: e.target.value })}>{(['planned', 'active', 'done', 'paused'] as const).map(s => <option key={s} value={s}>{statusLabel(s, t)}</option>)}</select>
      </label>
      <label className="field"><span>{t('Waits for', 'Menunggu')}</span>
        <select value={m.dependsOn ?? ''} onChange={e => save(m.id, { dependsOn: e.target.value || null })}>
          <option value="">{t('Nothing', 'Tidak ada')}</option>
          {others.map(x => <option key={x.id} value={x.id}>{title(x)}</option>)}
        </select>
      </label>
    </div>
    {others.length > 0 && (
      <div className="frow end">
        <label className="field"><span>{t('Combine with', 'Gabungkan dengan')}</span>
          <select value={other} onChange={e => setOther(e.target.value)}>
            <option value="">{t('Choose a mission', 'Pilih misi')}</option>
            {others.map(x => <option key={x.id} value={x.id}>{title(x)}</option>)}
          </select>
        </label>
        <button className="btn ghost sm" disabled={!partner} onClick={() => setAsking(true)}>{t('Combine', 'Gabungkan')}</button>
      </div>
    )}
    {asking && partner && (
      <Confirm title={t('Make them one mission?', 'Jadikan satu misi?')} yes={t('Combine', 'Gabungkan')} onYes={combine} onClose={() => setAsking(false)}>
        <p>{t(`“${title(partner)}” becomes part of “${title(m)}”. Its values, milestones and notes come along. This cannot be undone.`, `“${title(partner)}” menjadi bagian dari “${title(m)}”. Nilai, milestone, dan catatannya ikut. Ini tidak bisa dibatalkan.`)}</p>
      </Confirm>
    )}

    <h3 className="sec">{t('Discussion', 'Diskusi')}</h3>
    <Thread notes={family.talk[m.id] ?? []} add={text => change(`/family/review/missions/${m.id}/notes`, 'POST', { text })} />
  </>
}
