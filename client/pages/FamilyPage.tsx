import { useMemo, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router'
import { exampleFamilies } from '../../shared/examples.ts'
import { familyName, horizonYear } from '../../shared/names.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Details } from '../components/Details.tsx'
import { FavoriteButton } from '../components/FavoriteButton.tsx'
import { Journey } from '../components/Journey.tsx'
import { LangSwitch } from '../components/LangSwitch.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { RoadmapState } from '../components/RoadmapState.tsx'
import { useStartDialog } from '../components/StartDialog.tsx'
import { ValuesMatrix } from '../components/ValuesMatrix.tsx'
import { VisionBoard } from '../components/VisionBoard.tsx'
import { useDesk } from '../lib/desk.tsx'
import { useFavorites } from '../lib/favorites.ts'
import { useLang } from '../lib/lang.tsx'
import { useLoad } from '../lib/load.ts'
import { useMe } from '../lib/me.tsx'
import { useScreen } from '../lib/screen.ts'
import { NotFound } from './NotFound.tsx'

/** Any listed family, or an example, to look at but not change. */
export function FamilyPage() {
  const { t } = useLang()
  const { config } = useMe()
  const { selection, detail } = useDesk()
  const id = useParams().id!, asked = useSearchParams()[0].get('view')
  const example = useMemo(() => (config.showExamples ? exampleFamilies(t).find(f => f.id === id) : undefined), [id, t, config])
  const { state, load } = useLoad<PublicFamily>(example ? null : `/families/${encodeURIComponent(id)}`)

  const family = example ?? state
  if (family === 'missing') return <NotFound />
  if (typeof family === 'string') return <LoadState state={family} retry={load} />

  const views = { journey: t('Journey', 'Perjalanan'), vision: t('Vision', 'Visi'), values: t('Values', 'Nilai') }
  const view = asked === 'vision' || asked === 'values' ? asked : 'journey'
  const keys = (
    <nav className="jr-keys" aria-label={t('Views', 'Tampilan')}>
      {(['journey', 'vision', 'values'] as const).map(v => (
        <Link key={v} className="key sm" aria-current={v === view ? 'page' : undefined} to={`/f/${id}${v === 'journey' ? '' : `?view=${v}`}`}>{views[v]}</Link>
      ))}
    </nav>
  )
  return <>
    <VisitBar family={family} />
    {view === 'journey' ? <Journey key={family.id} family={family} keys={keys}><About family={family} /></Journey> : (
      <section className="journey">
        <div className="jr-bar">{keys}</div>
        <header className="jr-head"><div><h1>{familyName(family.name, t)}</h1><About family={family} /></div></header>
        <div className="jr-view">{view === 'vision' ? <VisionBoard family={family} /> : <ValuesMatrix values={family.values} />}</div>
        {view === 'vision' && <footer className="outro"><p>{t('A plan tells you what to do.', 'Rencana memberi tahu apa yang dikerjakan.')}</p><p>{t('A family map tells you why.', 'Peta keluarga memberi tahu alasannya.')}</p></footer>}
      </section>
    )}
    {selection && detail && createPortal(<Details family={family} />, detail)}
  </>
}

/** Whose family this is, the way back, and what a visitor can do with it. A member has it where the left panel was. */
function VisitBar({ family }: { family: PublicFamily }) {
  const { t } = useLang()
  const { me } = useMe()
  const { rail } = useDesk()
  const start = useStartDialog()
  const favorites = useFavorites()
  const beside = useScreen() === 'desktop' && me
  const name = familyName(family.name, t)
  const kind = family.example ? t('example family, shown read-only', 'keluarga contoh, hanya untuk dilihat') : t('shown read-only', 'hanya untuk dilihat')
  const bar = (
    <div className="sample-bar visit">
      <Link className="link" to="/gallery">← {t('Back to the gallery', 'Kembali ke galeri')}</Link>
      {me && <Link className="link" to="/">{me.family ? t('Back to your journey', 'Kembali ke perjalanan Anda') : t('Back to my missions', 'Kembali ke misi saya')}</Link>}
      <span>{me && `${t('You are visiting', 'Anda mengunjungi')} `}<b>{name}</b><span className="dot"> · </span>{kind}</span>
      {me?.family?.id !== family.id && (
        <span className="sample-do">
          <FavoriteButton name={name} on={favorites.ids.includes(family.id)} onClick={() => favorites.toggle(family.id)} />
          {!me?.family && <button className="btn sm" onClick={() => start.open({ id: family.id, name, missions: family.missions.length > 0 })}>{t('Start with a copy', 'Salin peta ini')}</button>}
        </span>
      )}
      {me && !beside && <LangSwitch />}
    </div>
  )
  return beside ? rail && createPortal(bar, rail) : bar
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return <div className="tile"><strong>{children}</strong><span>{label}</span></div>
}

/** Who they are and how far they have come, under the family's name. */
function About({ family }: { family: PublicFamily }) {
  const { t } = useLang()
  const { wife, husband } = family.members
  const steps = family.missions.flatMap(m => m.milestones)
  return (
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
        <Tile label={t('Years to our horizon', 'Tahun menuju cakrawala')}>{Math.max(0, horizonYear(family) - Math.max(new Date().getFullYear(), family.startingYear))}</Tile>
      </div>
    </div>
  )
}
