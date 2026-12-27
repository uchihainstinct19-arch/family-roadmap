import { Link } from 'react-router'
import { compareValues, dimensionInfo, dimensions, insightLabel, insights, pairUp } from '../../shared/compare.ts'
import { writtenBy } from '../../shared/desk.ts'
import { valueName } from '../../shared/names.ts'
import { begun } from '../../shared/steps.ts'
import type { MemberFamily, Role } from '../../shared/types.ts'
import { categoryName, roleLabel } from '../../shared/vocabulary.ts'
import { Locked } from '../components/Locked.tsx'
import { MissionCard } from '../components/MissionCard.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { StepStrip } from '../components/StepStrip.tsx'
import { useFacts } from '../lib/facts.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily } from '../lib/me.tsx'

const ROLES = ['wife', 'husband'] as const

/** Step 05: the missions of both side by side. */
export function Compare() {
  const { t } = useLang(), family = useFamily()
  return <>
    <StepStrip current="compare" />
    <section className="page">
      <PageHead number="05" title={t('Mission comparison', 'Perbandingan misi')} kicker={t('Hers × his', 'Istri × suami')}>
        {t('Look for what you share first. A difference is something to talk about, never a fault.', 'Cari dulu yang sama. Perbedaan adalah bahan bicara, bukan kesalahan.')}
      </PageHead>
      {begun(family) ? <SideBySide family={family} /> : <Locked>{t('This opens once both of you have submitted and one of you starts the review.', 'Halaman ini terbuka setelah Anda berdua mengirim dan salah satu memulai tinjauan.')}</Locked>}
    </section>
  </>
}

function SideBySide({ family }: { family: MemberFamily }) {
  const { t } = useLang(), facts = useFacts(), { wife: hers, husband: his } = writtenBy(family)
  const names: Record<Role, string> = { wife: family.members.wife?.name ?? roleLabel('wife', t), husband: family.members.husband?.name ?? roleLabel('husband', t) }
  const measured = { wife: dimensions(hers, facts), husband: dimensions(his, facts) }
  const { pairs, alone } = pairUp(hers, his), values = compareValues(hers, his), found = insights({ hers, his, values: family.values, names }, t)
  const value = (id: string) => { const v = family.values.find(x => x.id === id); return v ? valueName(v, t) : '' }
  const tags = (ids: string[]) => (ids.length ? <p className="tagrow">{ids.map(id => <span key={id} className="tag">{value(id)}</span>)}</p> : <p className="quiet">{t('None', 'Tidak ada')}</p>)

  return <>
    <section className="panel measures" aria-labelledby="measures">
      <div>
        <h2 className="sec" id="measures">{t('Six measures', 'Enam ukuran')}</h2>
        <p className="mirror-names"><span className="by by-wife"><i />{names.wife}</span><span className="by by-husband"><i />{names.husband}</span></p>
        <ul className="mirror">
          {measured.wife.map(({ key, value: a }, i) => {
            const b = measured.husband[i].value, { name, about } = dimensionInfo(key, t)
            return (
              <li key={key}>
                <p><b>{name}</b><span className="quiet">{about}</span></p>
                <div><output>{a}</output><span className="half her"><i style={{ width: `${a}%` }} /></span><span className="half him"><i style={{ width: `${b}%` }} /></span><output>{b}</output></div>
              </li>
            )
          })}
        </ul>
      </div>
      <Radar measured={measured} names={names} />
    </section>

    {found.length > 0 && <section>
      <h2 className="sec">{t('What stands out', 'Yang menonjol')}</h2>
      <ul className="insights">{found.map(f => <li key={f.kind} className={`panel ${f.kind}`}><p className="cap">{insightLabel(f.kind, t)}</p><h3>{f.title}</h3><p>{f.text}</p></li>)}</ul>
    </section>}

    <section>
      <h2 className="sec">{t('Face to face', 'Berhadapan')}</h2>
      {pairs.map(p => (
        <div key={p.hers.id} className="pair">
          <MissionCard mission={p.hers} by="wife" />
          <span className="pair-link cap">{'category' in p.link ? categoryName(p.link.category, t) : value(p.link.value)}</span>
          <MissionCard mission={p.his} by="husband" />
        </div>
      ))}
      {!pairs.length && <p className="quiet">{t('No mission of yours shares an area or a value with one of your partner’s yet.', 'Belum ada misi Anda yang sebidang atau senilai dengan misi pasangan.')}</p>}
    </section>
    {alone.wife.length + alone.husband.length > 0 && <section>
      <h2 className="sec">{t('On their own', 'Berdiri sendiri')}</h2>
      <div className="sides">{ROLES.map(r => <div key={r}><p className="cap">{names[r]}</p><ul className="mcards">{alone[r].map(m => <li key={m.id}><MissionCard mission={m} by={r} /></li>)}</ul>{!alone[r].length && <p className="quiet">{t('None', 'Tidak ada')}</p>}</div>)}</div>
    </section>}

    <section>
      <h2 className="sec">{t('Values behind your missions', 'Nilai di balik misi Anda')}</h2>
      <div className="three">
        <div className="panel"><p className="cap sub">{t('Both of you', 'Anda berdua')}</p>{tags(values.both)}</div>
        {ROLES.map(r => <div key={r} className="panel"><p className="cap sub">{t('Only', 'Hanya')} {names[r]}</p>{tags(values[r])}</div>)}
      </div>
    </section>
    <footer className="page-foot">
      <Link className="btn" to="/review">{t('Continue to priorities', 'Lanjut ke prioritas')}</Link>
      <span className="why">{t('Select a mission to edit it, discuss it, or combine it with another.', 'Pilih misi untuk mengubah, membahas, atau menggabungkannya.')}</span>
    </footer>
  </>
}

/** The same six numbers as two shapes. The list beside it says them in words. */
function Radar({ measured, names }: { measured: Record<Role, { key: Parameters<typeof dimensionInfo>[0]; value: number }[]>; names: Record<Role, string> }) {
  const { t } = useLang()
  const point = (i: number, r: number) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r].map(n => Math.round(n * 10) / 10) }
  const shape = (of: (i: number) => number) => Array.from({ length: 6 }, (_, i) => point(i, of(i)).join()).join(' ')
  return (
    <svg className="radar" viewBox="-150 -122 300 244" role="img" aria-label={t(`Six measures of ${names.wife} and ${names.husband} as two shapes`, `Enam ukuran ${names.wife} dan ${names.husband} sebagai dua bentuk`)}>
      {[25, 50, 75, 100].map(r => <polygon key={r} className="web" points={shape(() => r)} />)}
      {ROLES.map(r => <polygon key={r} className={r} points={shape(i => measured[r][i].value)} />)}
      {measured.wife.map(({ key }, i) => { const [x, y] = point(i, 109); return <text key={key} x={x} y={y + 3} textAnchor={Math.abs(x) < 1 ? 'middle' : x > 0 ? 'start' : 'end'}>{dimensionInfo(key, t).name.split(' ').slice(key === 'alignment' || key === 'personal' || key === 'impact' ? -1 : 0)[0]}</text> })}
    </svg>
  )
}
