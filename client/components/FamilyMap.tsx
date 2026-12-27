import type { ReactNode } from 'react'
import { horizonYear } from '../../shared/names.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { useDesk } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'
import { ConnectMap } from './ConnectMap.tsx'
import { Journey } from './Journey.tsx'
import { SectionHead } from './SectionHead.tsx'
import { ValuesMatrix } from './ValuesMatrix.tsx'

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return <div className="tile"><strong>{children}</strong><span>{label}</span></div>
}

/** Which version this is, or what it still waits for. */
export function RoadmapState({ family }: { family: PublicFamily }) {
  const { t, date } = useLang()
  const { wife, husband } = family.members
  return <span className="cap">{family.version ? `${t('Version', 'Versi')} ${family.version.number} · ${date(family.version.publishedAt)}` : wife && husband ? t('Roadmap in progress', 'Peta jalan sedang disusun') : t('Waiting for the partner to join', 'Menunggu pasangan bergabung')}</span>
}

/** The whole map: journey, connect and values. As a visitor sees it. */
export function FamilyMap({ family }: { family: PublicFamily }) {
  const { t } = useLang()
  const { select } = useDesk()
  const { wife, husband } = family.members
  const steps = family.missions.flatMap(m => m.milestones)
  const ahead = Math.max(0, horizonYear(family) - Math.max(new Date().getFullYear(), family.startingYear))

  return (
    <section className="tl-page">
      <Journey key={family.id} family={family}>
        <div className="hero-row">
          <div className="duo">
            <Avatar role="wife" size="md" pending={!wife} label={wife?.name ?? roleLabel('wife', t)} />
            <Avatar role="husband" size="md" pending={!husband} label={husband?.name ?? roleLabel('husband', t)} />
            <div><b>{[wife, husband].flatMap(m => m?.name ?? []).join(' & ')}</b><RoadmapState family={family} /></div>
          </div>
          <div className="tiles">
            <Tile label={t('Missions', 'Misi')}>{family.missions.length}</Tile>
            <Tile label={t('Family values', 'Nilai keluarga')}>{family.values.length}</Tile>
            <Tile label={t('Steps done', 'Milestone selesai')}>{steps.filter(s => s.done).length}<small>/{steps.length}</small></Tile>
            <Tile label={t('Years to our horizon', 'Tahun menuju cakrawala')}>{ahead}</Tile>
          </div>
        </div>
      </Journey>
      <section className="sect">
        <SectionHead number="02" title={t('Connect', 'Hubungkan')} kicker={t('Vision → missions → next step', 'Visi → misi → langkah berikutnya')} />
        <ConnectMap family={family} onMission={m => select({ kind: 'mission', id: m.id })} />
      </section>
      <section className="sect">
        <SectionHead number="03" title={t('Values', 'Nilai')} kicker={t('Importance × urgency', 'Kepentingan × kemendesakan')} />
        <ValuesMatrix values={family.values} />
      </section>
      <footer className="outro"><p>{t('A plan tells you what to do.', 'Rencana memberi tahu apa yang dikerjakan.')}</p><p>{t('A family map tells you why.', 'Peta keluarga memberi tahu alasannya.')}</p></footer>
    </section>
  )
}
