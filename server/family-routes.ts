import { Hono } from 'hono'
import type pg from 'pg'
import { invalid, readBody, readName, readText, readYear } from './input.ts'
import { createInvitation, revokeInvitation } from './invitations.ts'
import { swapRole, updateFamily, type FamilyPatch, type Member } from './setup.ts'

type Env = { Variables: { userId: string; member: Member } }

/** Every field of a family patch, with how it is read. Null means it cannot be used. */
const FIELDS: { [K in keyof Required<FamilyPatch>]: (v: unknown) => FamilyPatch[K] | null } = {
  listed: v => (typeof v === 'boolean' ? v : null),
  name: v => (typeof v === 'string' && !v.trim() ? '' : readName(v, 60)),
  description: v => readText(v, 240),
  startingYear: v => readYear(v, 1950, 2100),
  myName: v => readName(v),
  partnerName: v => (typeof v === 'string' && !v.trim() ? '' : readName(v)),
}

/** Everything a member does to their own family. The person is signed in already. */
export function familyRoutes({ pool }: { pool: pg.Pool }) {
  const app = new Hono<Env>()

  app.use(async (c, next) => {
    const userId = c.get('userId')
    const { rows: [m] } = await pool.query('select family_id, role from family_member where user_id = $1', [userId])
    if (!m) return c.json({ error: 'not_found' }, 404)
    c.set('member', { userId, familyId: m.family_id, role: m.role })
    await next()
  })

  app.patch('/', async c => {
    const body = await readBody(c.req)
    const patch: Record<string, unknown> = {}
    for (const [field, read] of Object.entries(FIELDS)) {
      if (!(field in body)) continue
      patch[field] = read(body[field])
      if (patch[field] === null) return c.json(invalid(field), 400)
    }
    if (!Object.keys(patch).length) return c.json(invalid('body'), 400)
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

  return app
}
