import type pg from 'pg'
import { exampleFamilies } from '../shared/examples.ts'
import type { Lang, PublicFamily } from '../shared/types.ts'
import { readFamily } from './families.ts'
import { countCopy } from './insight.ts'

/** The roadmap someone wants to start from: what they can see of it and no more. Null when it is not shown to them. */
export async function readSource(pool: pg.Pool, from: unknown, userId: string, lang: Lang, showExamples: boolean): Promise<PublicFamily | null> {
  if (typeof from !== 'string') return null
  const example = showExamples && exampleFamilies((en, id) => (lang === 'id' ? id : en)).find(f => f.id === from)
  return example || readFamily(pool, from, userId)
}

/** Fills a new family with another one's values, vision and missions. Years move along, and nothing is done or agreed to yet. */
export async function copyInto(c: pg.PoolClient, family: { id: string; startingYear: number }, userId: string, source: PublicFamily): Promise<void> {
  await countCopy(c, source.id)
  const shift = family.startingYear - source.startingYear
  const ids = new Map<string, string>()
  const real = (values: string[]) => values.flatMap(v => ids.get(v) ?? [])
  for (const [i, v] of source.values.entries()) {
    const { rows: [row] } = await c.query(
      'insert into family_value (family_id, preset_key, name, quadrant, position) values ($1, $2, $3, $4, $5) returning id', [family.id, v.presetKey, v.name, v.quadrant, i])
    ids.set(v.id, row.id)
  }
  if (source.vision) {
    await c.query('insert into family_vision (family_id, title, statement, horizon_year, value_ids) values ($1, $2, $3, $4, $5)',
      [family.id, source.vision.title, source.vision.statement, source.vision.horizonYear + shift, real(source.vision.valueIds)])
  }
  // Private drafts of the person who starts, like missions they had written themselves.
  for (const [i, m] of source.missions.entries()) {
    const { rows: [row] } = await c.query(
      `insert into mission (owner_user_id, family_id, title, description, category, start_year, years, classification, value_must, value_want, value_can,
         expected_outcome, priority_column, position, start_month)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) returning id`,
      [userId, family.id, m.title, m.description, m.category, m.startYear + shift, m.years, m.flag, m.must, m.want, m.can, m.outcome, m.column, i, m.startMonth ?? null])
    for (const v of real(m.valueIds)) await c.query('insert into mission_value values ($1, $2)', [row.id, v])
    for (const s of m.milestones) await c.query('insert into mission_milestone (mission_id, title, years_after_start, month) values ($1, $2, $3, $4)', [row.id, s.title, s.after, s.month ?? null])
  }
}
