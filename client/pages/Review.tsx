import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { boardOf } from '../../shared/desk.ts'
import { begun } from '../../shared/steps.ts'
import type { Column, MemberFamily } from '../../shared/types.ts'
import { COLUMNS, columnInfo } from '../../shared/vocabulary.ts'
import { Activities } from '../components/Activities.tsx'
import { Icon } from '../components/Icon.tsx'
import { Locked } from '../components/Locked.tsx'
import { MissionCard } from '../components/MissionCard.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useToast } from '../components/Toast.tsx'
import { useBoard } from '../components/Together.tsx'
import { useDrag } from '../lib/drag.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { useSettle } from '../lib/motion.ts'

/** Step 06: what comes first, decided together. */
export function Review() {
  const { t } = useLang(), family = useFamily()
  return <>
    <StepStrip current="review" />
    <section className="page wide">
      <PageHead number="06" title={t('Priority review', 'Tinjauan prioritas')} kicker={t('Must × want × could × later', 'Harus × ingin × bisa × nanti')}>
        {t('Drag each mission to where it belongs, or select it and use the buttons. You both see every change.', 'Seret setiap misi ke tempatnya, atau pilih lalu gunakan tombol. Anda berdua melihat setiap perubahan.')}
      </PageHead>
      {begun(family) ? <Board family={family} /> : <Locked>{t('This opens once both of you have submitted and one of you starts the review.', 'Halaman ini terbuka setelah Anda berdua mengirim dan salah satu memulai tinjauan.')}</Locked>}
    </section>
  </>
}

function Board({ family }: { family: MemberFamily }) {
  const { t } = useLang(), { change } = useMe(), save = useBoard(), toast = useToast(), navigate = useNavigate()
  /** What was just dropped, until the server has it. */
  const [moved, setMoved] = useState<{ id: string; column: Column; before: string | null } | null>(null)
  const turn = useRef(0)
  let missions = boardOf(family)
  if (moved && missions.some(m => m.id === moved.id)) {
    const m = missions.find(x => x.id === moved.id)!, rest = missions.filter(x => x !== m), at = moved.before ? rest.findIndex(x => x.id === moved.before) : -1
    missions = rest.toSpliced(at < 0 ? rest.length : at, 0, { ...m, column: moved.column })
  }
  const box = useDrag<HTMLDivElement>(async (id, zone, before, dropped) => {
    const column = zone as Column, mine = ++turn.current
    from(id, dropped)
    setMoved({ id, column, before })
    await save(id, { column, before })
    if (mine === turn.current) setMoved(null)
  })
  const from = useSettle(box, 'data-drag', missions.map(m => m.id + m.column).join())
  const finish = (skipped: boolean) => change('/family/review/finish', 'POST', { skipped }).then(() => navigate('/plan'), () => toast(t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.')))

  return <>
    <div className="board" ref={box}>
      {COLUMNS.map(c => {
        const { title, icon } = columnInfo(c, t), here = missions.filter(m => m.column === c)
        return (
          <section key={c} className="board-col" data-drop={c} aria-label={title}>
            <h2><Icon name={icon} size={16} />{title}<em>{here.length}</em></h2>
            <ul className="mcards">{here.map(m => <li key={m.id} data-drag={m.id}><MissionCard mission={m} by={m.by} /></li>)}</ul>
            {!here.length && <p className="quiet">{t('Drop a mission here', 'Letakkan misi di sini')}</p>}
          </section>
        )
      })}
    </div>
    <footer className="page-foot">
      {family.review.state === 'open' ? <>
        <button className="btn" onClick={() => finish(false)}>{t('Continue to planning', 'Lanjut ke perencanaan')}</button>
        <button className="link" onClick={() => finish(true)}>{t('Skip for now', 'Lewati dulu')}</button>
        <span className="why">{t('You can come back and move missions at any time.', 'Anda bisa kembali dan memindahkan misi kapan saja.')}</span>
      </> : <Link className="btn" to="/plan">{t('Continue to planning', 'Lanjut ke perencanaan')}</Link>}
    </footer>
    {family.activity.length > 0 && <section className="panel"><h2 className="sec">{t('Recent activity', 'Aktivitas terbaru')}</h2><Activities activity={family.activity} /></section>}
  </>
}
