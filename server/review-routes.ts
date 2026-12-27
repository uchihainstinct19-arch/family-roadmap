import { Hono, type Context } from 'hono'
import type pg from 'pg'
import { COLUMNS } from '../shared/vocabulary.ts'
import { invalid, isId, readBody, readPatch, readText, readYear, type Readers } from './input.ts'
import { addMissionNote, changeOnBoard, combine, confirmPlan, finishReview, planAll, publish, startReview, type BoardPatch, type Reviewed } from './review.ts'
import type { Member } from './setup.ts'

const gone = { error: 'not_found' }
const yes = (v: unknown) => (typeof v === 'boolean' ? v : undefined)
const id = (v: unknown) => (v === null || isId(v) ? v : undefined)
const BOARD: Readers<BoardPatch> = {
  column: v => COLUMNS.find(c => c === v), before: id, shared: yes, planned: yes, dependsOn: id,
  status: v => (['planned', 'active', 'done', 'paused'] as const).find(s => s === v),
  startYear: v => readYear(v, 1950, 2150) ?? undefined,
}

/** Steps 04 to 07: what the two of them do together with their missions. The family routes have found the member already. */
export function reviewRoutes(pool: pg.Pool) {
  const app = new Hono<{ Variables: { userId: string; member: Member } }>()
  const reply = (c: Context, outcome: Reviewed, status: 201 | 204 = 204) =>
    outcome === 'ok' ? c.body(null, status) : outcome === null ? c.json(gone, 404) : c.json({ error: outcome }, 409)

  app.post('/start', async c => reply(c, await startReview(pool, c.get('member'))))
  app.post('/plan-all', async c => reply(c, await planAll(pool, c.get('member'))))
  app.post('/publish', async c => reply(c, await publish(pool, c.get('member'))))
  app.post('/finish', async c => {
    const { skipped } = await readBody(c.req)
    return typeof skipped === 'boolean' ? reply(c, await finishReview(pool, c.get('member'), skipped)) : c.json(invalid('skipped'), 400)
  })
  app.post('/confirm', async c => {
    const { confirmed } = await readBody(c.req)
    return typeof confirmed === 'boolean' ? reply(c, await confirmPlan(pool, c.get('member'), confirmed)) : c.json(invalid('confirmed'), 400)
  })

  app.use('/missions/:id/*', async (c, next) => (isId(c.req.param('id')) ? next() : c.json(gone, 404)))
  app.patch('/missions/:id', async c => {
    const patch = readPatch(BOARD, await readBody(c.req))
    return typeof patch === 'string' ? c.json(invalid(patch), 400) : reply(c, await changeOnBoard(pool, c.get('member'), c.req.param('id'), patch))
  })
  app.post('/missions/:id/combine', async c => {
    const { with: other } = await readBody(c.req)
    return isId(other) ? reply(c, await combine(pool, c.get('member'), c.req.param('id'), other)) : c.json(gone, 404)
  })
  app.post('/missions/:id/notes', async c => {
    const text = readText((await readBody(c.req)).text, 600)
    return text ? reply(c, await addMissionNote(pool, c.get('member'), c.req.param('id'), text), 201) : c.json(invalid('text'), 400)
  })
  return app
}
