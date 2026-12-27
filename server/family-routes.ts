import { Hono, type Context, type MiddlewareHandler } from 'hono'
import type pg from 'pg'
import { QUADRANTS } from '../shared/vocabulary.ts'
import { invalid, isId, readBody, readName, readText, readYear } from './input.ts'
import { createInvitation, revokeInvitation } from './invitations.ts'
import type { Hub } from './live.ts'
import { swapRole, updateFamily, type FamilyPatch, type Member } from './setup.ts'
import { addValue, moveValue, removeValue, writeValueNote } from './values.ts'
import { addVisionNote, agree, pictureType, readPicture, setPicture, updateVision, type VisionPatch } from './vision.ts'

const gone = { error: 'not_found' }
type Env = { Variables: { userId: string; member: Member } }

/** Each field of a patch, with how it is read. Undefined means it cannot be used. */
type Readers<P> = { [K in keyof P]-?: (v: unknown) => P[K] | undefined }
const FAMILY: Readers<FamilyPatch> = {
  listed: v => (typeof v === 'boolean' ? v : undefined),
  name: v => (typeof v === 'string' && !v.trim() ? '' : readName(v, 60) ?? undefined),
  description: v => readText(v, 240) ?? undefined,
  startingYear: v => readYear(v, 1950, 2100) ?? undefined,
  myName: v => readName(v) ?? undefined,
  partnerName: v => (typeof v === 'string' && !v.trim() ? '' : readName(v) ?? undefined),
}
const VISION: Readers<VisionPatch> = {
  title: v => readText(v, 80) ?? undefined,
  statement: v => readText(v, 600) ?? undefined,
  horizonYear: v => (v === null ? null : readYear(v, 1950, 2150) ?? undefined),
  valueIds: v => (Array.isArray(v) && v.length <= 100 && v.every(isId) ? [...new Set(v)] : undefined),
  skipped: v => (typeof v === 'boolean' ? v : undefined),
}

/** The patch in this body, or the name of the first field that cannot be used. */
function readPatch<P extends object>(readers: Readers<P>, body: Record<string, unknown>): P | string {
  const patch: Record<string, unknown> = {}
  for (const [field, read] of Object.entries(readers) as [string, (v: unknown) => unknown][]) {
    if (!(field in body)) continue
    patch[field] = read(body[field])
    if (patch[field] === undefined) return field
  }
  return Object.keys(patch).length ? patch as P : 'body'
}

/** Everything a member does to their own family. The person is signed in already. */
export function familyRoutes({ pool, hub, limitUploads }: { pool: pg.Pool; hub: Hub; limitUploads: MiddlewareHandler }) {
  const app = new Hono<Env>()

  app.use(async (c, next) => {
    const userId = c.get('userId')
    const { rows: [m] } = await pool.query('select family_id, role from family_member where user_id = $1', [userId])
    if (!m) return c.json(gone, 404)
    c.set('member', { userId, familyId: m.family_id, role: m.role })
    await next()
    if (c.req.method !== 'GET' && c.res.ok) hub.changed(m.family_id)
  })

  app.patch('/', async c => {
    const patch = readPatch(FAMILY, await readBody(c.req))
    if (typeof patch === 'string') return c.json(invalid(patch), 400)
    return await updateFamily(pool, c.get('member'), patch) === 'ok' ? c.body(null, 204) : c.json({ error: 'joined' }, 409)
  })

  app.post('/swap-role', async c =>
    await swapRole(pool, c.get('member')) === 'ok' ? c.body(null, 204) : c.json({ error: 'joined' }, 409))

  app.post('/invitation', async c =>
    await createInvitation(pool, c.get('member')) === 'ok' ? c.body(null, 204) : c.json({ error: 'joined' }, 409))

  app.delete('/invitation', async c => {
    await revokeInvitation(pool, c.get('member'))
    return c.body(null, 204)
  })

  app.post('/values', async c => {
    const name = readName((await readBody(c.req)).name, 40)
    if (!name) return c.json(invalid('name'), 400)
    const added = await addValue(pool, c.get('member'), name)
    return typeof added === 'string' ? c.json({ error: added }, 409) : c.json(added, 201)
  })

  app.patch('/values/:id', async c => {
    const id = c.req.param('id'), body = await readBody(c.req), { quadrant, before = null } = body
    if (!isId(id) || (before !== null && !isId(before))) return c.json(gone, 404)
    let found: boolean
    if ('note' in body) {
      const note = readText(body.note, 240)
      if (note === null) return c.json(invalid('note'), 400)
      found = await writeValueNote(pool, c.get('member'), id, note)
    } else if ('quadrant' in body) {
      const square = QUADRANTS.find(q => q === quadrant) ?? null
      if (square !== quadrant) return c.json(invalid('quadrant'), 400)
      found = await moveValue(pool, c.get('member'), id, square, before)
    } else return c.json(invalid('body'), 400)
    return found ? c.body(null, 204) : c.json(gone, 404)
  })

  app.delete('/values/:id', async c => {
    const id = c.req.param('id')
    return isId(id) && await removeValue(pool, c.get('member'), id) ? c.body(null, 204) : c.json(gone, 404)
  })

  type Outcome = Awaited<ReturnType<typeof updateVision>>
  const reply = (c: Context, outcome: Outcome, status: 201 | 204 = 204) =>
    outcome === null ? c.body(null, status) : 'refused' in outcome ? c.json({ error: outcome.refused }, 409) : c.json(invalid(outcome.invalid), 400)

  app.patch('/vision', async c => {
    const patch = readPatch(VISION, await readBody(c.req))
    return typeof patch === 'string' ? c.json(invalid(patch), 400) : reply(c, await updateVision(pool, c.get('member'), patch))
  })

  app.post('/vision/agreement', async c => {
    const body = await readBody(c.req), { agreed } = body, statement = readText(body.statement, 600)
    if (typeof agreed !== 'boolean') return c.json(invalid('agreed'), 400)
    if (statement === null) return c.json(invalid('statement'), 400)
    return reply(c, await agree(pool, c.get('member'), agreed, statement))
  })

  app.post('/vision/notes', async c => {
    const text = readText((await readBody(c.req)).text, 600)
    return text ? reply(c, await addVisionNote(pool, c.get('member'), text), 201) : c.json(invalid('text'), 400)
  })

  app.get('/vision/image', async c => {
    const picture = await readPicture(pool, c.get('member'))
    return picture ? c.body(new Uint8Array(picture.data), 200, { 'Content-Type': picture.type }) : c.json(gone, 404)
  })

  app.put('/vision/image', limitUploads, async c => {
    const data = Buffer.from(await c.req.arrayBuffer()), type = pictureType(data)
    return type ? reply(c, await setPicture(pool, c.get('member'), { data, type })) : c.json(invalid('image'), 400)
  })

  app.delete('/vision/image', async c => reply(c, await setPicture(pool, c.get('member'), null)))

  return app
}
