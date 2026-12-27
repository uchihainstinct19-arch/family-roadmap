import type pg from 'pg'
import { asPublic } from '../shared/desk.ts'
import { isSubmitted } from '../shared/steps.ts'
import type { Column, Status, WrittenMission } from '../shared/types.ts'
import { logActivity } from './activity.ts'
import { tx } from './db.ts'
import { lockWriter, planChanged, readMissions } from './missions.ts'
import { notify } from './notices.ts'
import { lockFamily, type Member } from './setup.ts'

export type BoardPatch = Partial<{ column: Column; before: string | null; shared: boolean; status: Status; planned: boolean; startYear: number; dependsOn: string | null }>
type Refused = 'before' | 'waiting' | 'reviewing' | 'empty' | 'unconfirmed' | 'published' | 'circle'
/** Null when there is no such mission in their family. */
export type Reviewed = 'ok' | Refused | null

const stateOf = async (c: pg.PoolClient, familyId: string) => (await c.query('select review_state, plan_changed, confirmed_by_wife, confirmed_by_husband from family where id = $1', [familyId])).rows[0]
/** Changes something once the review has begun. One at a time in each family. */
const inReview = (pool: pg.Pool, m: Member, change: (c: pg.PoolClient, state: string) => Promise<Reviewed>): Promise<Reviewed> => tx(pool, async c => {
  await lockFamily(c, m.familyId)
  const { review_state: state } = await stateOf(c, m.familyId)
  return state === 'before' ? 'before' : change(c, state)
})
const everyone = async (c: pg.PoolClient, familyId: string) => (await c.query<{ user_id: string; role: 'wife' | 'husband'; name: string }>('select user_id, role, name from family_member where family_id = $1 order by user_id', [familyId])).rows

export const startReview = (pool: pg.Pool, m: Member): Promise<Reviewed> => tx(pool, async c => {
  // Whoever writes or takes back missions holds their own row, so both are held until this is decided.
  const members = await everyone(c, m.familyId)
  for (const p of members) await lockWriter(c, p.user_id)
  await lockFamily(c, m.familyId)
  if ((await stateOf(c, m.familyId)).review_state !== 'before') return 'ok'
  if (members.length < 2) return 'waiting'
  for (const p of members) if (!isSubmitted(await readMissions(c, { familyId: m.familyId, ownerId: p.user_id }))) return 'waiting'
  await c.query(`update family set review_state = 'open' where id = $1`, [m.familyId])
  // From now on both see them in one order.
  await c.query('update mission m set position = o.n from (select id, row_number() over (order by position, created_at, id) - 1 as n from mission where family_id = $1) o where m.id = o.id', [m.familyId])
  await logActivity(c, m, 'started')
  await notify(c, m.familyId, 'started', { name: members.find(p => p.user_id === m.userId)!.name }, { except: m.userId })
  return 'ok'
})

export const finishReview = (pool: pg.Pool, m: Member, skipped: boolean) => inReview(pool, m, async c => {
  await c.query('update family set review_state = $2 where id = $1', [m.familyId, skipped ? 'skipped' : 'finished'])
  await logActivity(c, m, skipped ? 'skipped' : 'finished')
  return 'ok'
})

export const changeOnBoard = (pool: pg.Pool, m: Member, id: string, p: BoardPatch) => inReview(pool, m, async c => {
  const { rows } = await c.query('select id, title, priority_column, start_year, depends_on from mission where family_id = $1 order by position, created_at, id', [m.familyId])
  const mission = rows.find(r => r.id === id)
  if (!mission) return null
  if (p.dependsOn) {
    if (!rows.some(r => r.id === p.dependsOn)) return null
    for (let at: string | null = p.dependsOn; at; at = rows.find(r => r.id === at)?.depends_on ?? null) if (at === id) return 'circle'
  }
  if (p.column !== undefined || p.before !== undefined) {
    const order = rows.map(r => r.id).filter(x => x !== id), at = p.before ? order.indexOf(p.before) : -1
    order.splice(at < 0 ? order.length : at, 0, id)
    await c.query('update mission m set position = o.n from unnest($2::uuid[]) with ordinality o(id, n) where m.id = o.id and m.family_id = $1', [m.familyId, order])
  }
  await c.query(
    `update mission set priority_column = coalesce($2, priority_column), shared = coalesce($3, shared), status = coalesce($4, status), planned = coalesce($5, planned),
       start_year = coalesce($6, start_year), depends_on = case when $7 then $8 else depends_on end, moved_by = case when $2 is not null then $9 else moved_by end where id = $1`,
    [id, p.column, p.shared, p.status, p.planned, p.startYear, p.dependsOn !== undefined, p.dependsOn ?? null, m.userId])
  const { title } = mission
  if (p.column && p.column !== mission.priority_column) await logActivity(c, m, 'moved', { title, column: p.column })
  if (p.shared) await logActivity(c, m, 'shared', { title })
  if (p.planned === false) await logActivity(c, m, 'unplanned', { title })
  else if (p.planned || p.startYear !== undefined) await logActivity(c, m, 'planned', { title, year: p.startYear ?? mission.start_year })
  // How far something has come is not part of the plan.
  if (Object.keys(p).some(k => k !== 'status')) await planChanged(c, m.familyId)
  return 'ok'
})

/** Puts every mission on the plan, in the year it was written to start. */
export const planAll = (pool: pg.Pool, m: Member) => inReview(pool, m, async c => {
  await c.query('update mission set planned = true where family_id = $1', [m.familyId])
  await planChanged(c, m.familyId)
  return 'ok'
})

export const addMissionNote = (pool: pg.Pool, m: Member, id: string, text: string) => inReview(pool, m, async c =>
  (await c.query(
    `insert into note (family_id, mission_id, author_id, author_name, author_role, text)
     select f.family_id, x.id, f.user_id, f.name, f.role, $3 from family_member f join mission x on x.family_id = f.family_id where f.user_id = $1 and x.id = $2`, [m.userId, id, text])).rowCount ? 'ok' : null)

/** Makes one shared mission of two. The first keeps its name and years; everything else of the other is added to it. */
export const combine = (pool: pg.Pool, m: Member, id: string, other: string) => inReview(pool, m, async c => {
  const { rows } = await c.query('select id, title, description, start_year from mission where family_id = $1 and id = any($2::uuid[])', [m.familyId, [id, other]])
  const kept = rows.find(r => r.id === id), gone = rows.find(r => r.id === other)
  if (!kept || !gone || kept === gone) return null
  const description = [kept.description, [gone.title, gone.description].filter(Boolean).join(': ')].filter(Boolean).join('\n').slice(0, 500)
  await c.query('update mission set shared = true, description = $2, depends_on = nullif(depends_on, $3) where id = $1', [id, description, other])
  await c.query('insert into mission_value select $1, family_value_id from mission_value where mission_id = $2 on conflict do nothing', [id, other])
  // Its milestones keep their years.
  await c.query('update mission_milestone set mission_id = $1, years_after_start = greatest(0, least(80, years_after_start + $3)) where mission_id = $2', [id, other, gone.start_year - kept.start_year])
  await c.query('update note set mission_id = $1 where mission_id = $2', [id, other])
  await c.query('update mission set depends_on = $1 where depends_on = $2 and id <> $1', [id, other])
  await c.query('delete from mission where id = $1', [other])
  await logActivity(c, m, 'combined', { title: kept.title, other: gone.title })
  await planChanged(c, m.familyId)
  return 'ok'
})

const planned = async (c: pg.PoolClient, familyId: string) => {
  const missions = []
  for (const p of await everyone(c, familyId)) for (const w of await readMissions(c, { familyId, ownerId: p.user_id })) if (w.planned) missions.push({ by: p.role, mission: w as WrittenMission })
  return missions.sort((a, b) => a.mission.position - b.mission.position)
}

export const confirmPlan = (pool: pg.Pool, m: Member, confirmed: boolean) => inReview(pool, m, async (c, state) => {
  if (state === 'open') return 'reviewing'
  if (confirmed && !(await planned(c, m.familyId)).length) return 'empty'
  const { rows: [f] } = await c.query(`update family f set confirmed_by_${m.role} = $2 from family b where f.id = $1 and b.id = f.id returning b.confirmed_by_${m.role} as before`, [m.familyId, confirmed])
  if (confirmed && !f.before) {
    await logActivity(c, m, 'confirmed')
    const me = (await everyone(c, m.familyId)).find(p => p.user_id === m.userId)!
    await notify(c, m.familyId, 'confirmed', { name: me.name }, { except: m.userId })
  }
  return 'ok'
})

/** Keeps the plan as a numbered version, which is what everyone else sees from now on. */
export const publish = (pool: pg.Pool, m: Member) => inReview(pool, m, async c => {
  const f = await stateOf(c, m.familyId)
  if (!f.confirmed_by_wife || !f.confirmed_by_husband) return 'unconfirmed'
  if (!f.plan_changed) return 'published'
  const missions = await planned(c, m.familyId)
  if (!missions.length) return 'empty'
  const { rows: [{ number }] } = await c.query(
    `insert into roadmap_version (family_id, number, published_by, confirmed_by_wife, confirmed_by_husband, snapshot)
     select $1, coalesce(max(number), 0) + 1, $2, true, true, $3 from roadmap_version where family_id = $1 returning number`,
    [m.familyId, m.userId, JSON.stringify(missions.map(x => asPublic(x.by)(x.mission)))])
  await c.query('update family set plan_changed = false where id = $1', [m.familyId])
  await logActivity(c, m, 'published', { number })
  const me = (await everyone(c, m.familyId)).find(p => p.user_id === m.userId)!
  await notify(c, m.familyId, 'published', { name: me.name, number }, { except: m.userId })
  return 'ok'
})
