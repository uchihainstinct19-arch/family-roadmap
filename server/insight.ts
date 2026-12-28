import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type pg from 'pg'
import type { FamilyName } from '../shared/types.ts'
import { publicView } from './families.ts'

export type Counted = { id: string | null; name: FamilyName | null; count: number }
/** Nothing here says who: numbers, hosts, and the names families show in the gallery. */
export type Insight = {
  days: { day: string; visitors: number }[]
  sources: { name: string; visitors: number }[]
  /** A family without an id is all the hidden and deleted ones together. An example has an id and no name. */
  opened: Counted[]; copied: Counted[]
  recent: { type: 'started' | 'joined' | 'published' | 'copied'; at: string }[]
  totals: { families: number; couples: number; published: number }
}

const today = () => new Date().toISOString().slice(0, 10)
const add = (c: pg.Pool | pg.PoolClient, kind: 'visit' | 'open' | 'copy', visitor: string, { family = '', source = '' }) =>
  c.query('insert into insight (day, kind, visitor, family, source) values ($1, $2, $3, $4, $5) on conflict do nothing', [today(), kind, visitor, family, source])

/** Tells visitors of one day apart. Once the key of that day is deleted, nobody can find out who they were. */
export function createCounter(pool: pg.Pool) {
  let kept: { day: string; key: string } | undefined
  async function visitor(address: string, agent: string) {
    const day = today()
    if (kept?.day !== day) {
      await pool.query('delete from insight_key where day <> $1', [day])
      await pool.query('insert into insight_key values ($1, $2) on conflict do nothing', [day, randomBytes(32).toString('hex')])
      kept = { day, key: (await pool.query('select key from insight_key where day = $1', [day])).rows[0].key }
    }
    return createHash('sha256').update(JSON.stringify([kept.key, address, agent])).digest('base64url')
  }
  return {
    visit: async (address: string, agent: string, source: string) => { await add(pool, 'visit', await visitor(address, agent), { source }) },
    open: async (address: string, agent: string, family: string) => { await add(pool, 'open', await visitor(address, agent), { family }) },
  }
}

/** Counts a copy. Everyone starts a family once, so it need not say who. */
export const countCopy = (c: pg.PoolClient, family: string) => add(c, 'copy', randomUUID(), { family })

/** The host someone came from, or nothing when that is this site or not a host. */
export function readSource(v: unknown, own: string): string {
  const host = typeof v === 'string' && v.length <= 100 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v) ? v.toLowerCase().replace(/^www\./, '') : ''
  return host === own.replace(/^www\./, '') ? '' : host
}

const MOST = 10

export async function readInsight(pool: pg.Pool, days: number): Promise<Insight> {
  const last = today(), since = new Date(Date.parse(last) - (days - 1) * 86_400_000).toISOString().slice(0, 10)
  const ask = async (sql: string, values: unknown[] = []) => (await pool.query(sql, values)).rows
  const most = async (kind: 'open' | 'copy'): Promise<Counted[]> => {
    const rows = await ask(
      `select f.id as listed, case when f.id is not null or i.family like 'example-%' then i.family end as shown, count(*)::int as count
       from insight i left join family f on f.public_id = i.family and f.listed_in_gallery and f.other_start_of is null
       where kind = $1 and day >= $2 group by 1, 2 order by count desc, shown limit $3`, [kind, since, MOST])
    const names = new Map((await publicView(pool, rows.flatMap(r => r.listed ?? []))).map(f => [f.id, f.name]))
    return rows.map(r => ({ id: r.shown, name: names.get(r.shown) ?? null, count: r.count }))
  }
  const [visits, sources, opened, copied, recent, [totals]] = await Promise.all([
    ask(`select to_char(d, 'YYYY-MM-DD') as day, count(i.visitor)::int as visitors
         from generate_series($1::date, $2::date, '1 day') d left join insight i on i.day = d::date and i.kind = 'visit' group by d order by d`, [since, last]),
    ask(`select source as name, count(*)::int as visitors from insight where kind = 'visit' and day >= $1 group by source order by visitors desc, source limit $2`, [since, MOST]),
    most('open'), most('copy'),
    ask(`select type, date_trunc('hour', at) as at from (
           select 'started' as type, created_at as at from family
           union all select 'joined', m.joined_at from family_member m join family f on f.id = m.family_id where m.joined_at > f.created_at
           union all select 'published', published_at from roadmap_version
           union all select 'copied', hour from insight where kind = 'copy') a
         order by a.at desc limit 20`),
    ask(`select count(*)::int as families,
           (count(*) filter (where (select count(*) from family_member m where m.family_id = f.id) = 2))::int as couples,
           (count(*) filter (where exists (select 1 from roadmap_version v where v.family_id = f.id)))::int as published
         from family f where other_start_of is null`),
  ])
  return {
    days: visits as Insight['days'], sources: sources as Insight['sources'], opened, copied,
    recent: recent.map(r => ({ type: r.type, at: r.at.toISOString() })), totals: totals as Insight['totals'],
  }
}
