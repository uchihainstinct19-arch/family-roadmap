import { useState, type ReactNode } from 'react'
import { familyName, horizonYear } from '../../shared/names.ts'
import type { PublicFamily, PublicMission } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'
import { ConnectMap } from './ConnectMap.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { MissionDrawer } from './MissionDrawer.tsx'
import { SectionHead } from './SectionHead.tsx'
import { Timeline } from './Timeline.tsx'
import { ValuesMatrix } from './ValuesMatrix.tsx'

function Tile({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return <div className="tile"><span className="tile-ic"><Icon name={icon} size={20} /></span><strong>{children}</strong><span>{label}</span></div>
}

/** The whole map: journey, connect and values. The same for a member at home and for a visitor. */
export function FamilyMap({ family }: { family: PublicFamily }) {
  const { t, date } = useLang()
  const [mission, setMission] = useState<PublicMission | null>(null)
  const { wife, husband } = family.members
  const steps = family.missions.flatMap(m => m.milestones)
  const ahead = Math.max(0, horizonYear(family) - Math.max(new Date().getFullYear(), family.startingYear))

  return (
    <section className="tl-page">
      <header className="hero">
        <p className="over"><span />{t('Family roadmap', 'Peta jalan keluarga')}{family.example && ` · ${t('example', 'contoh')}`}<span /></p>
        <h1 className="poster">{familyName(family.name, t)}</h1>
        <p className="tagline">{family.vision?.statement ?? t('The journey through time starts here. The years fill in as the family plans them.', 'Perjalanan dimulai di sini. Tahun-tahunnya terisi seiring keluarga merencanakannya.')}</p>
        <div className="hero-row">
          <div className="duo">
            <Avatar role="wife" size="lg" pending={!wife} label={wife?.name ?? roleLabel('wife', t)} />
            <Avatar role="husband" size="lg" pending={!husband} label={husband?.name ?? roleLabel('husband', t)} />
            <div>
              <b>{[wife, husband].flatMap(m => m?.name ?? []).join(' & ')}</b>
              <span className="cap">{family.version ? `${t('Version', 'Versi')} ${family.version.number} · ${date(family.version.publishedAt)}` : wife && husband ? t('Roadmap in progress', 'Peta jalan sedang disusun') : t('Waiting for the partner to join', 'Menunggu pasangan bergabung')}</span>
            </div>
          </div>
          <div className="tiles">
            <Tile icon="flag" label={t('Missions', 'Misi')}>{family.missions.length}</Tile>
            <Tile icon="grid" label={t('Family values', 'Nilai keluarga')}>{family.values.length}</Tile>
            <Tile icon="check" label={t('Steps done', 'Milestone selesai')}>{steps.filter(s => s.done).length}<small>/{steps.length}</small></Tile>
            <Tile icon="clock" label={t('Years to our horizon', 'Tahun menuju cakrawala')}>{ahead}</Tile>
          </div>
        </div>
      </header>

      <section className="sect">
        <Timeline
          key={family.id} family={family} onMission={setMission}
          head={controls => <SectionHead number="01" title={t('Journey', 'Perjalanan')} kicker={t('Years × milestones', 'Tahun × milestone')}>{controls}</SectionHead>}
        />
      </section>
      <div className="flow" aria-hidden="true" />
      <section className="sect">
        <SectionHead number="02" title={t('Connect', 'Hubungkan')} kicker={t('Vision → missions → next step', 'Visi → misi → langkah berikutnya')} />
        <ConnectMap family={family} onMission={setMission} />
      </section>
      <div className="flow" aria-hidden="true" />
      <section className="sect">
        <SectionHead number="03" title={t('Values', 'Nilai')} kicker={t('Importance × urgency', 'Kepentingan × kemendesakan')} />
        <ValuesMatrix values={family.values} />
      </section>
      <footer className="outro"><p>{t('A plan tells you what to do.', 'Rencana memberi tahu apa yang dikerjakan.')}</p><p>{t('A family map tells you why.', 'Peta keluarga memberi tahu alasannya.')}</p></footer>
      {mission && <MissionDrawer key={mission.id} family={family} mission={mission} onClose={() => setMission(null)} />}
    </section>
  )
}
