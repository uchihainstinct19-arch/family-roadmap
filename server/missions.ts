import type pg from 'pg'
import type { Column, Flag, WrittenMission } from '../shared/types.ts'
import { isSubmitted } from '../shared/steps.ts'
import { tx } from './db.ts'
import { notify } from './notices.ts'

/** Whoever is writing: their missions belong to their family, or only to them when they have none. */
export type Writer = { userId: string; familyId: string | null }
export type MissionPatch = Partial<Pick<WrittenMission, 'title' | 'description' | 'category' | 'startYear' | 'startMonth' | 'years' | 'flag' | 'must' | 'want' | 'can' | 'importance' | 'outcome' | 'valueIds'>>
export type MilestonePatch = Partial<{ title: string; after: number; month: number | null; done: boolean }>
/** Null when there is no such mission of theirs. */
export type Outcome = 'ok' | 'submitted' | 'before' | null

/** The plan is no longer what the two of them confirmed. */
export const planChanged = (c: pg.PoolClient, familyId: string) =>
  c.query('update family set confirmed_by_wife = false, confirmed_by_husband = false, plan_changed = true where id = $1', [familyId])

export const MOST_MISSIONS = 100
const MOST_MILESTONES = 30
const COLUMN: Record<Flag, Column> = { must: 'must', want: 'want', can: 'could' }

/**
 * One person's missions in a family, or outside any. For anyone but their author, ask with `forPartner`:
 * it gives none at all while a single one of them is not submitted.
 */
export async function readMissions(
  db: pg.Pool | pg.PoolClient, { familyId, ownerId, forPartner = false }: { familyId: string | null; ownerId: string; forPartner?: boolean },
): Promise<WrittenMission[]> {
  const { rows } = await db.query(
    `select m.id, m.title, m.description, m.category, m.classification as flag, m.value_must as must, m.value_want as want, m.value_can as can,
       m.start_year as "startYear", m.start_month as "startMonth", m.years, m.expected_outcome as outcome, m.importance, m.submitted_at is not null as submitted,
       m.shared, m.status, m.priority_column as "column", m.position, m.planned, m.depends_on as "dependsOn", (select role from family_member f where f.user_id = m.moved_by and f.family_id = m.family_id) as "movedBy",
       array(select x.family_value_id from mission_value x join family_value v on v.id = x.family_value_id where x.mission_id = m.id order by v.position, v.id) as "valueIds",
       coalesce((select json_agg(json_build_object('id', s.id, 'title', s.title, 'after', s.years_after_start, 'month', s.month, 'done', s.done) order by s.seq)
         from mission_milestone s where s.mission_id = m.id), '[]') as milestones
     from mission m where m.owner_user_id = $1 and m.family_id is not distinct from $2::uuid
       and (not $3 or not exists (select 1 from mission d where d.owner_user_id = $1 and d.family_id = $2 and d.submitted_at is null))
     order by m.position, m.created_at, m.id`, [ownerId, familyId, forPartner])
  return rows
}

/** One person's changes wait for each other, so that nothing is added or changed while they submit. Does not block anyone who refers to the person. */
export const lockWriter = (c: pg.PoolClient, userId: string) => c.query('select 1 from "user" where id = $1 for no key update', [userId])

/** Whether the two of them have begun to decide together. From then on every mission belongs to both. */
const begun = async (c: pg.PoolClient, familyId: string | null) =>
  Boolean(familyId && (await c.query(`select 1 from family where id = $1 and review_state <> 'before'`, [familyId])).rowCount)

/**
 * Changes one mission of theirs, unless it is submitted. Once the review has begun either of the two changes any of them,
 * and both have to confirm the plan again. `own` is for what only the author does, `ticking` for what is no part of the plan.
 */
const write = (
  pool: pg.Pool, userId: string, id: string, change: (c: pg.PoolClient) => Promise<Outcome | void>, { own = false, ticking = false } = {},
): Promise<Outcome> => tx(pool, async c => {
  await lockWriter(c, userId)
  const { rows: [m] } = await c.query('select submitted_at, family_id, owner_user_id = $2 as mine from mission where id = $1', [id, userId])
  const together = m && await begun(c, m.family_id)
  if (!m || (!m.mine && (own || !together || !(await c.query('select 1 from family_member where user_id = $1 and family_id = $2', [userId, m.family_id])).rowCount))) return null
  if (!together && m.submitted_at) return 'submitted'
  if (!together && ticking) return 'before'
  const outcome = await change(c)
  if (together && !ticking) await planChanged(c, m.family_id)
  return outcome === undefined ? 'ok' : outcome
})

export const addMission = (pool: pg.Pool, w: Writer): Promise<{ id: string } | 'locked' | 'submitted' | 'full'> => tx(pool, async c => {
  await lockWriter(c, w.userId)
  if (w.familyId && !(await c.query('select 1 from family_value where family_id = $1 limit 1', [w.familyId])).rowCount) return 'locked'
  const { rows } = await c.query('select submitted_at, position from mission where owner_user_id = $1 and family_id is not distinct from $2::uuid', [w.userId, w.familyId])
  const together = await begun(c, w.familyId)
  if (!together && rows.some(m => m.submitted_at)) return 'submitted'
  if (rows.length >= MOST_MISSIONS) return 'full'
  // Where it would lie among the partner's missions is told only once those can be read.
  const all = together ? (await c.query('select position from mission where family_id = $1', [w.familyId])).rows : rows
  const { rows: [{ id }] } = await c.query(
    `insert into mission (owner_user_id, family_id, position, start_year, submitted_at)
     values ($1, $2, $3, greatest($4, (select starting_year from family where id = $2)), case when $5 then now() end) returning id`,
    [w.userId, w.familyId, Math.max(-1, ...all.map(m => m.position)) + 1, new Date().getFullYear(), together])
  if (together) await planChanged(c, w.familyId!)
  return { id }
})

export const updateMission = (pool: pg.Pool, userId: string, id: string, p: MissionPatch): Promise<Outcome> => write(pool, userId, id, async c => {
  await c.query(
    `update mission set title = coalesce($2, title), description = coalesce($3, description), category = coalesce($4, category),
       start_year = coalesce($5, start_year), years = coalesce($6, years), classification = coalesce($7, classification), priority_column = coalesce($8, priority_column),
       value_must = coalesce($9, value_must), value_want = coalesce($10, value_want), value_can = coalesce($11, value_can),
       importance = coalesce($12, importance), expected_outcome = coalesce($13, expected_outcome),
       start_month = case when $14 then $15 else start_month end
     where id = $1`,
    [id, p.title, p.description, p.category, p.startYear, p.years, p.flag, p.flag && COLUMN[p.flag], p.must, p.want, p.can, p.importance, p.outcome, p.startMonth !== undefined, p.startMonth ?? null])
  if (!p.valueIds) return
  await c.query('delete from mission_value where mission_id = $1', [id])
  // A value the partner has just removed is left out. The lock keeps it from going away between looking and writing.
  await c.query(
    `insert into mission_value (mission_id, family_value_id)
     select m.id, v.id from mission m join family_value v on v.family_id = m.family_id or (m.family_id is null and v.owner_user_id = m.owner_user_id)
     where m.id = $1 and v.id = any($2::uuid[]) for key share of v`, [id, p.valueIds])
})

export const removeMission = (pool: pg.Pool, userId: string, id: string): Promise<Outcome> =>
  write(pool, userId, id, async c => { await c.query('delete from mission where id = $1', [id]) }, { own: true })

export async function addMilestone(pool: pg.Pool, userId: string, id: string): Promise<{ id: string } | 'full' | Exclude<Outcome, 'ok'>> {
  let added: { id: string } | 'full' = 'full'
  const outcome = await write(pool, userId, id, async c => {
    const { rows } = await c.query(
      `insert into mission_milestone (mission_id, years_after_start) select id, years from mission
       where id = $1 and (select count(*) from mission_milestone where mission_id = $1) < $2 returning id`, [id, MOST_MILESTONES])
    if (rows[0]) added = { id: rows[0].id }
  })
  return outcome === 'ok' ? added : outcome
}

export const updateMilestone = (pool: pg.Pool, userId: string, id: string, step: string, p: MilestonePatch): Promise<Outcome> => write(pool, userId, id, async c => {
  const { rowCount } = await c.query(
    'update mission_milestone set title = coalesce($3, title), years_after_start = coalesce($4, years_after_start), done = coalesce($5, done), month = case when $6 then $7 else month end where id = $1 and mission_id = $2',
    [step, id, p.title, p.after, p.done, p.month !== undefined, p.month ?? null])
  // The mission's status follows its milestones.
  if (p.done !== undefined) await c.query(
    `update mission set status = (select case when bool_and(done) then 'done' when bool_or(done) then 'active' else 'planned' end from mission_milestone where mission_id = $1) where id = $1`, [id])
  return rowCount ? 'ok' : null
}, { ticking: Object.keys(p).join() === 'done' })

export const removeMilestone = (pool: pg.Pool, userId: string, id: string, step: string): Promise<Outcome> => write(pool, userId, id, async c =>
  (await c.query('delete from mission_milestone where id = $1 and mission_id = $2', [step, id])).rowCount ? 'ok' : null)

type Submitted = 'ok' | 'empty' | { untitled: string }
/** Shows all of someone's missions to their partner. */
export const submitMissions = (pool: pg.Pool, w: { userId: string; familyId: string }): Promise<Submitted> => tx(pool, async c => {
  await lockWriter(c, w.userId)
  const mine = await readMissions(c, { familyId: w.familyId, ownerId: w.userId })
  if (!mine.length) return 'empty'
  if (isSubmitted(mine)) return 'ok'
  const untitled = mine.find(m => !m.title.trim())
  if (untitled) return { untitled: untitled.id }
  await c.query('update mission set submitted_at = coalesce(submitted_at, now()) where owner_user_id = $1 and family_id = $2', [w.userId, w.familyId])
  const { rows: [me] } = await c.query('select name from family_member where user_id = $1', [w.userId])
  await notify(c, w.familyId, 'submitted', { name: me.name, missions: mine.length }, { except: w.userId })
  return 'ok'
})

/** Makes them private drafts again, until the review begins. The notice goes too, since it tells how many there are. */
export const reopenMissions = (pool: pg.Pool, w: { userId: string; familyId: string }): Promise<'ok' | 'reviewing'> => tx(pool, async c => {
  await lockWriter(c, w.userId)
  if (await begun(c, w.familyId)) return 'reviewing'
  await c.query('update mission set submitted_at = null where owner_user_id = $1 and family_id = $2', [w.userId, w.familyId])
  await c.query(`delete from notification where family_id = $1 and type = 'submitted' and user_id <> $2`, [w.familyId, w.userId])
  return 'ok'
})
