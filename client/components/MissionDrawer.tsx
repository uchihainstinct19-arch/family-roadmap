import { useEffect, useRef } from 'react'
import { familyName } from '../../shared/names.ts'
import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import { categoryName, FLAGS, flagInfo } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { FlagMark } from './marks.tsx'
import { View3D } from './Mission3D.tsx'
import { MissionFacts } from './MissionFacts.tsx'

/** One published mission, to read. A native dialog: it holds focus, closes with Escape and gives focus back. */
export function MissionDrawer({ family, mission: m, onClose }: { family: PublicFamily; mission: PublicMission; onClose(): void }) {
  const { t } = useLang()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal() }, [])
  const close = () => dialog.current!.close()
  const name = familyName(family.name, t)

  return (
    <dialog ref={dialog} className="drawer" aria-labelledby="mission-title" onClose={onClose} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div className="dr">
        <header className="dr-head">
          <p className="kicker">{t('Mission', 'Misi')}</p>
          <button className="ic x" onClick={close} aria-label={t('Close', 'Tutup')}>×</button>
        </header>
        <p className="lock-note">{t(`This mission is on the roadmap of ${name}. It is read-only here.`, `Misi ini ada di peta jalan ${name}. Di sini hanya untuk dibaca.`)}</p>
        <article className="tld-m">
          <h2 id="mission-title">{m.title}</h2>
          <MissionFacts family={family} mission={m} />
        </article>
        <section>
          <h3 className="sec">{t('Classification', 'Klasifikasi')}</h3>
          <div className="cls">
            {FLAGS.map(f => (
              <div key={f} className={`cls-row ${m.flag === f ? 'on' : ''}`}>
                <span className="cls-pick"><FlagMark flag={f} /><span>{flagInfo(f, t).question}</span></span>
                <span className="range"><span className="bar"><i style={{ width: `${m[f] * 10}%` }} /></span><output>{m[f]}</output></span>
              </div>
            ))}
          </div>
          <p className="quiet">{categoryName(m.category, t)} · {t(`starts in ${m.startYear}`, `mulai ${m.startYear}`)}</p>
        </section>
        <footer className="dr-foot"><View3D mission={m} values={family.values} /><button className="btn sm" onClick={close}>{t('Done', 'Selesai')}</button></footer>
      </div>
    </dialog>
  )
}
