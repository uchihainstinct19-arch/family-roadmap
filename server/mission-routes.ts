import { Hono, type Context } from 'hono'
import type pg from 'pg'
import { CATEGORIES, FLAGS } from '../shared/vocabulary.ts'
import { invalid, isId, readBody, readIds, readPatch, readText, readYear as readWhole, type Readers } from './input.ts'
import type { Hub } from './live.ts'
import {
  addMilestone, addMission, removeMilestone, removeMission, reopenMissions, submitMissions, updateMilestone, updateMission, type MilestonePatch, type MissionPatch, type Outcome, type Writer,
} from './missions.ts'
import { adoptMission } from './own.ts'

const gone = { error: 'not_found' }
type Env = { Variables: { userId: string; writer: Writer; tellBoth: boolean } }

const month = (v: unknown) => (v === null ? null : readWhole(v, 1, 12) ?? undefined)
const weight = (v: unknown) => readWhole(v, 0, 10) ?? undefined
const MISSION: Readers<MissionPatch> = {
  title: v => readText(v, 80) ?? undefined,
  description: v => readText(v, 500) ?? undefined,
  outcome: v => readText(v, 300) ?? undefined,
  category: v => CATEGORIES.find(c => c.key === v)?.key,
  startYear: v => readWhole(v, 1950, 2150) ?? undefined,
  startMonth: month,
  years: v => readWhole(v, 0, 80) ?? undefined,
  flag: v => FLAGS.find(f => f === v),
  must: weight, want: weight, can: weight,
  importance: v => readWhole(v, 1, 5) ?? undefined,
  valueIds: readIds,
}
const MILESTONE: Readers<MilestonePatch> = {
  title: v => readText(v, 80) ?? undefined,
  after: v => readWhole(v, 0, 80) ?? undefined,
  month,
  done: v => (typeof v === 'boolean' ? v : undefined),
}

/** What someone does to their own missions, with a family or without. The person is signed in already. */
export function missionRoutes({ pool, hub }: { pool: pg.Pool; hub: Hub }) {
  const app = new Hono<Env>()

  app.use(async (c, next) => {
    const userId = c.get('userId')
    const { rows: [m] } = await pool.query(
      `select m.family_id, f.review_state <> 'before' as together from family_member m join family f on f.id = m.family_id where m.user_id = $1`, [userId])
    const familyId: string | null = m?.family_id ?? null
    c.set('writer', { userId, familyId })
    await next()
    // The partner is not told that a draft changed, only the writer's other pages are. In the review there are no drafts.
    if (c.req.method !== 'GET' && c.res.ok) hub.changed(familyId ?? userId, c.get('tellBoth') || m?.together ? {} : { only: userId })
  })

  app.post('/submit', async c => {
    const { userId, familyId } = c.get('writer')
    if (!familyId) return c.json({ error: 'no_family' }, 409)
    const outcome = await submitMissions(pool, { userId, familyId })
    if (outcome === 'empty') return c.json({ error: outcome }, 409)
    if (outcome !== 'ok') return c.json({ error: 'untitled', id: outcome.untitled }, 409)
    c.set('tellBoth', true)
    return c.body(null, 204)
  })
  app.post('/reopen', async c => {
    const { userId, familyId } = c.get('writer')
    if (!familyId) return c.json({ error: 'no_family' }, 409)
    if (await reopenMissions(pool, { userId, familyId }) === 'reviewing') return c.json({ error: 'reviewing' }, 409)
    c.set('tellBoth', true)
    return c.body(null, 204)
  })

  app.use('/:id/*', async (c, next) => (isId(c.req.param('id')) ? next() : c.json(gone, 404)))
  app.use('/:id/milestones/:step', async (c, next) => (isId(c.req.param('step')) ? next() : c.json(gone, 404)))

  const reply = (c: Context, outcome: Outcome) =>
    outcome === 'ok' ? c.body(null, 204) : outcome === null ? c.json(gone, 404) : c.json({ error: outcome }, 409)
  const created = (c: Context, added: { id: string } | string | null) =>
    added === null ? c.json(gone, 404) : typeof added === 'string' ? c.json({ error: added }, 409) : c.json(added, 201)

  app.post('/', async c => created(c, await addMission(pool, c.get('writer'))))

  app.post('/:id/adopt', async c => {
    const { userId, familyId } = c.get('writer')
    if (!familyId) return c.json({ error: 'no_family' }, 409)
    const adopted = await adoptMission(pool, { userId, familyId }, c.req.param('id'))
    return adopted === null ? c.json(gone, 404) : typeof adopted === 'string' ? c.json({ error: adopted }, 409) : c.json(adopted)
  })

  app.patch('/:id', async c => {
    const patch = readPatch(MISSION, await readBody(c.req))
    return typeof patch === 'string' ? c.json(invalid(patch), 400) : reply(c, await updateMission(pool, c.get('userId'), c.req.param('id'), patch))
  })
  app.delete('/:id', async c => reply(c, await removeMission(pool, c.get('userId'), c.req.param('id'))))

  app.post('/:id/milestones', async c => created(c, await addMilestone(pool, c.get('userId'), c.req.param('id'))))
  app.patch('/:id/milestones/:step', async c => {
    const patch = readPatch(MILESTONE, await readBody(c.req))
    return typeof patch === 'string' ? c.json(invalid(patch), 400) : reply(c, await updateMilestone(pool, c.get('userId'), c.req.param('id'), c.req.param('step'), patch))
  })
  app.delete('/:id/milestones/:step', async c => reply(c, await removeMilestone(pool, c.get('userId'), c.req.param('id'), c.req.param('step'))))

  return app
}
