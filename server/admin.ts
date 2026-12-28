import { createHash, timingSafeEqual } from 'node:crypto'
import { Hono, type MiddlewareHandler } from 'hono'
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie'
import type pg from 'pg'
import type { Config } from './config.ts'
import { readBody } from './input.ts'
import { readInsight } from './insight.ts'

const HOURS = 12, PATH = '/api/admin'
const same = (a: string, b: string) => {
  const [x, y] = [a, b].map(s => createHash('sha256').update(s).digest())
  return timingSafeEqual(x, y)
}

/** The insight page of whoever runs this server. Has nothing to do with the accounts of families. */
export function adminRoutes({ admin, pool, config, limitLogins }: { admin: NonNullable<Config['admin']>; pool: pg.Pool; config: Config; limitLogins: MiddlewareHandler }) {
  const routes = new Hono()
  // A new email or password ends every login made with the old one.
  const secret = JSON.stringify([config.authSecret, admin.email, admin.password])
  const cookie = { path: PATH, httpOnly: true, sameSite: 'Strict', secure: config.baseUrl.startsWith('https:') } as const

  routes.post('/login', limitLogins, async c => {
    const { email, password } = await readBody(c.req)
    const right = [same(String(email).trim().toLowerCase(), admin.email), typeof password === 'string' && same(password, admin.password)]
    if (right.includes(false)) return c.json({ error: 'wrong_login' }, 401)
    await setSignedCookie(c, 'admin', String(Date.now() + HOURS * 3_600_000), secret, { ...cookie, maxAge: HOURS * 3600 })
    return c.body(null, 204)
  })
  routes.post('/logout', c => {
    deleteCookie(c, 'admin', cookie)
    return c.body(null, 204)
  })
  routes.use(async (c, next) => {
    if (!(Number(await getSignedCookie(c, secret, 'admin') || 0) > Date.now())) return c.json({ error: 'sign_in' }, 401)
    await next()
  })
  routes.get('/insight', async c => c.json(await readInsight(pool, [7, 30, 90].find(d => String(d) === c.req.query('days')) ?? 30)))
  return routes
}
