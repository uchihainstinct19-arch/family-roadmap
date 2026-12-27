import type pg from 'pg'
import { valueKey } from '../shared/names.ts'
import type { PublicValue, WrittenMission } from '../shared/types.ts'
import { tx } from './db.ts'
import { lockWriter, MOST_MISSIONS, readMissions } from './missions.ts'

/** What someone has outside any family: all they wrote before having one, or what was set aside from another start. */
export type Own = { values: PublicValue[]; missions: WrittenMission[] }

export async function readOwn(pool: pg.Pool, userId: string): Promise<Own> {
  const [{ rows: values }, missions] = await Promise.all([
    pool.query('select id, preset_key as "presetKey", name, quadrant from family_value where owner_user_id = $1 order by position, id', [userId]),
    readMissions(pool, { familyId: null, ownerId: userId }),
  ])
  return { values, missions }
}

type Named = Pick<PublicValue, 'presetKey' | 'name'>
/**
 * Points missions that are about to enter a family at the family's own values of the same name.
 * Those it lacks are added, not placed yet, or left off when `add` is false. A value that no mission needs any more is gone.
 */
export async function bringValues(
  c: pg.PoolClient, { values, missions, familyId, add }: { values: string[]; missions: string[]; familyId: string; add: boolean },
): Promise<{ added: number; left: Named[] }> {
  type Row = Named & { id: string; position: number }
  const columns = 'id, preset_key as "presetKey", name, position'
  const { rows: there } = await c.query<Row>(`select ${columns} from family_value where family_id = $1`, [familyId])
  const { rows: coming } = await c.query<Row>(`select ${columns} from family_value where id = any($1::uuid[]) order by position, id`, [values])
  const known = new Map(there.map(v => [valueKey(v), v.id]))
  const left: Named[] = []
  let position = Math.max(-1, ...there.map(v => v.position)), added = 0
  for (const v of coming) {
    let to = known.get(valueKey(v))
    if (!to && add) {
      const { rows: [created] } = await c.query<{ id: string }>(
        'insert into family_value (family_id, preset_key, name, position) values ($1, $2, $3, $4) returning id', [familyId, v.presetKey, v.name, ++position])
      to = created.id
      known.set(valueKey(v), to)
      added++
    }
    if (to) await c.query('insert into mission_value select mission_id, $2 from mission_value where family_value_id = $1 and mission_id = any($3::uuid[]) on conflict do nothing', [v.id, to, missions])
    else left.push({ presetKey: v.presetKey, name: v.name })
    await c.query('delete from mission_value where family_value_id = $1 and mission_id = any($2::uuid[])', [v.id, missions])
    await c.query('delete from family_value v where id = $1 and not exists (select 1 from mission_value x where x.family_value_id = v.id)', [v.id])
  }
  return { added, left }
}

/** After two accounts became one: of values with the same name the first stays, and serves the missions of the others. */
export async function mergeOwnValues(c: pg.PoolClient, userId: string): Promise<void> {
  const { rows } = await c.query<Named & { id: string }>(
    'select id, preset_key as "presetKey", name from family_value where owner_user_id = $1 order by position, id', [userId])
  const kept = new Map<string, string>()
  for (const v of rows) {
    const first = kept.get(valueKey(v))
    if (!first) { kept.set(valueKey(v), v.id); continue }
    await c.query('insert into mission_value select mission_id, $2 from mission_value where family_value_id = $1 on conflict do nothing', [v.id, first])
    await c.query('delete from family_value where id = $1', [v.id])
  }
}

/** Takes everything someone has on their own into the family they start, still as private drafts. */
export async function bringOwn(c: pg.PoolClient, userId: string, familyId: string): Promise<void> {
  const ids = async (sql: string) => (await c.query<{ id: string }>(sql, [userId])).rows.map(r => r.id)
  const missions = await ids('select id from mission where owner_user_id = $1 and family_id is null')
  await bringValues(c, { values: await ids('select id from family_value where owner_user_id = $1'), missions, familyId, add: true })
  // After those of a copied roadmap.
  await c.query(
    'update mission set family_id = $2, position = position + (select count(*) from mission x where x.family_id = $2) where id = any($1::uuid[])', [missions, familyId])
}

/** Moves one mission that was set aside into the family, as a private draft. Gives the values the family does not have. */
export const adoptMission = (pool: pg.Pool, w: { userId: string; familyId: string }, id: string): Promise<{ left: Named[] } | 'locked' | 'submitted' | 'full' | null> => tx(pool, async c => {
  await lockWriter(c, w.userId)
  if (!(await c.query('select 1 from mission where id = $1 and owner_user_id = $2 and family_id is null', [id, w.userId])).rowCount) return null
  if (!(await c.query('select 1 from family_value where family_id = $1 limit 1', [w.familyId])).rowCount) return 'locked'
  const { rows: mine } = await c.query('select submitted_at, position from mission where owner_user_id = $1 and family_id = $2', [w.userId, w.familyId])
  const { rows: [f] } = await c.query(`select review_state <> 'before' as together from family where id = $1`, [w.familyId])
  if (!f.together && mine.some(m => m.submitted_at)) return 'submitted'
  if (mine.length >= MOST_MISSIONS) return 'full'
  const { rows: used } = await c.query<{ id: string }>('select family_value_id as id from mission_value where mission_id = $1', [id])
  // A new value among the shared ones would tell the partner something about a private draft.
  const { left } = await bringValues(c, { values: used.map(v => v.id), missions: [id], familyId: w.familyId, add: false })
  await c.query('update mission set family_id = $2, position = $3, submitted_at = case when $4 then now() end where id = $1', [id, w.familyId, Math.max(-1, ...mine.map(m => m.position)) + 1, f.together])
  return { left }
})
