import { readFileSync } from 'node:fs'
import type { HttpBindings } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { compress } from 'hono/compress'
import { createMiddleware } from 'hono/factory'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import type pg from 'pg'
import { toCard } from '../shared/names.ts'
import { exampleFamilies } from '../shared/examples.ts'
import { readMe } from './account.ts'
import { adminRoutes } from './admin.ts'
import type { Auth } from './auth.ts'
import type { Config } from './config.ts'
import { readSource } from './copy.ts'
import { createFamily, isShownToOthers, readFamily, readGallery, type Gallery } from './families.ts'
import { familyRoutes } from './family-routes.ts'
import { forget } from './forget.ts'
import { createCounter, readSource as readHost } from './insight.ts'
import { invalid, isId, readBody, readName } from './input.ts'
import { acceptInvitation, declineInvitation, readInvitation } from './invitations.ts'
import { createLimiter } from './limit.ts'
import type { Hub } from './live.ts'
import { memberView } from './member-view.ts'
import { missionRoutes } from './mission-routes.ts'
import { markRead } from './notices.ts'
import { addValue, removeOwnValue } from './values.ts'

export type Deps = { config: Config; pool: pg.Pool; auth: Auth; hub: Hub }
type Env = { Bindings: Partial<HttpBindings>; Variables: { userId: string | null; address: string } }

export function createApp({ config, pool, auth, hub }: Deps) {
  const app = new Hono<Env>()
  const origin = new URL(config.baseUrl).origin

  const { cdnUrl } = config, files = cdnUrl ? ["'self'", cdnUrl] : undefined

  app.use(secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], objectSrc: ["'none'"], baseUri: ["'none'"], frameAncestors: ["'none'"],
      ...(files && { scriptSrc: files, styleSrc: files, fontSrc: files }),
    },
  }))
  // Real names are on these pages. Visitors may open them; search engines should not list them.
  const noindex = createMiddleware(async (c, next) => { await next(); c.header('X-Robots-Tag', 'noindex') })
  app.use('/f/*', noindex)
  app.use('/join/*', noindex)
  app.use('/admin', noindex)
  app.use('/api/families/*', noindex)
  app.use('/api/*', async (c, next) => { await next(); c.header('Cache-Control', 'no-store') })
  const atMost = (kb: number) => bodyLimit({ maxSize: kb * 1024, onError: c => c.json({ error: 'too_large' }, 413) })
  const text = atMost(100), picture = atMost(500)
  app.use('/api/*', (c, next) => (c.req.path === '/api/family/vision/image' ? picture : text)(c, next))

  app.get('/health', async c => {
    try {
      await pool.query('select 1')
      return c.json({ ok: true })
    } catch {
      return c.json({ ok: false }, 503)
    }
  })

  // Limits count by address. Only Railway's own proxy may say what that address is.
  app.use('/api/*', async (c, next) => {
    c.set('address', (config.onRailway && c.req.header('x-real-ip')) || c.env?.incoming?.socket.remoteAddress || '127.0.0.1')
    await next()
  })
  const limited = (max: number, minutes: number) => {
    const allow = createLimiter(max, minutes * 60_000)
    return createMiddleware<Env>(async (c, next) => {
      if (config.rateLimit && !allow(c.get('address'))) return c.json({ error: 'too_many' }, 429)
      await next()
    })
  }

  app.all('/api/auth/*', c => {
    const headers = new Headers(c.req.raw.headers)
    headers.set('x-real-ip', c.get('address'))
    return auth.handler(new Request(c.req.raw, { headers }))
  })

  const api = new Hono<Env>()

  api.use(async (c, next) => {
    if (!['GET', 'HEAD'].includes(c.req.method) && c.req.header('origin') !== origin) return c.json({ error: 'wrong_origin' }, 403)
    const { headers, response } = await auth.api.getSession({ headers: c.req.raw.headers, returnHeaders: true })
    c.set('userId', response?.user.id ?? null)
    await next()
    // Using the app renews the session, so its cookie has to be renewed too.
    for (const cookie of headers?.getSetCookie() ?? []) c.header('set-cookie', cookie, { append: true })
  })

  const signedIn = createMiddleware<{ Variables: { userId: string } }>(async (c, next) => {
    if (!c.get('userId')) return c.json({ error: 'sign_in' }, 401)
    await next()
  })

  api.get('/config', c => c.json({
    address: origin,
    showExamples: config.showExamples,
    google: Boolean(config.google),
    facebook: Boolean(config.facebook),
    email: Boolean(config.resend || config.mailLogCodes),
  }))

  api.get('/me', async c => {
    const userId = c.get('userId')
    return c.json(userId ? await readMe(pool, userId, origin) : null)
  })

  api.patch('/me', signedIn, async c => {
    const body = await readBody(c.req)
    if (body.language !== 'en' && body.language !== 'id') return c.json(invalid('language'), 400)
    await pool.query('update "user" set language = $2 where id = $1', [c.get('userId'), body.language])
    return c.body(null, 204)
  })

  api.delete('/me', signedIn, async c => {
    const userId = c.get('userId'), familyId = await forget(pool, userId)
    for (const space of [userId, familyId]) if (space) hub.changed(space)
    return c.body(null, 204)
  })

  /** Counts a visit, or that a family was opened. Keeps no address, no browser name and nothing about who. */
  const counter = createCounter(pool), examples = new Set(exampleFamilies(en => en).map(f => f.id))
  api.post('/visit', limited(120, 1), async c => {
    const { from, family } = await readBody(c.req), agent = c.req.header('user-agent') ?? '', address = c.get('address')
    if (/bot|crawl|spider/i.test(agent)) return c.body(null, 204)
    if (family === undefined) await counter.visit(address, agent, readHost(from, new URL(origin).hostname))
    else if (typeof family === 'string' && (config.showExamples && examples.has(family) || await isShownToOthers(pool, family, c.get('userId')))) await counter.open(address, agent, family)
    return c.body(null, 204)
  })
  if (config.admin) api.route('/admin', adminRoutes({ admin: config.admin, pool, config, limitLogins: limited(10, 15) }))

  api.post('/me/notices/read', signedIn, async c => {
    await markRead(pool, c.get('userId'))
    return c.body(null, 204)
  })

  api.post('/families', signedIn, async c => {
    const body = await readBody(c.req)
    const name = readName(body.name)
    if (!name) return c.json(invalid('name'), 400)
    if (body.role !== 'wife' && body.role !== 'husband') return c.json(invalid('role'), 400)
    let source
    if (body.from !== undefined) {
      source = await readSource(pool, body.from, c.get('userId'), body.language === 'id' ? 'id' : 'en', config.showExamples)
      if (!source) return c.json({ error: 'source_gone' }, 404)
    }
    const { publicId } = await createFamily(pool, c.get('userId'), { name, role: body.role }, source ?? undefined)
    hub.changed(c.get('userId'))
    return c.json({ id: publicId }, 201)
  })

  api.get('/gallery', async c => {
    const userId = c.get('userId')
    const page = await readGallery(pool, userId, c.req.query('cursor'))
    if (!page) return c.json(invalid('cursor'), 400)
    const own = userId ? await memberView(pool, userId, origin) : null
    return c.json({ own: own && { ...toCard(own), listed: own.listed }, ...page } satisfies Gallery)
  })

  api.get('/families/:id', async c => {
    const f = await readFamily(pool, c.req.param('id'), c.get('userId'))
    return f ? c.json(f) : c.json({ error: 'not_found' }, 404)
  })

  api.use('/invitations/*', limited(60, 1))
  api.get('/invitations/:token', async c => {
    const view = await readInvitation(pool, c.req.param('token'), c.get('userId'))
    return view ? c.json(view) : c.json({ error: 'not_found' }, 404)
  })
  api.post('/invitations/:token/accept', signedIn, async c => {
    const body = await readBody(c.req)
    const name = readName(body.name)
    if (!name) return c.json(invalid('name'), 400)
    if (body.role !== 'wife' && body.role !== 'husband') return c.json(invalid('role'), 400)
    const joined = await acceptInvitation(pool, c.req.param('token'), c.get('userId'), { name, role: body.role })
    if (typeof joined === 'string') return c.json({ error: joined }, joined === 'not_found' ? 404 : 409)
    hub.changed(joined.familyId)
    hub.changed(c.get('userId'))
    if (joined.closedFamily) hub.changed(joined.closedFamily)
    return c.json({ missions: joined.missions, values: joined.values })
  })
  api.post('/invitations/:token/decline', async c => {
    const declined = await declineInvitation(pool, c.req.param('token'), c.get('userId'))
    if (typeof declined === 'string') return c.json({ error: declined }, declined === 'not_found' ? 404 : 409)
    hub.changed(declined.familyId)
    return c.body(null, 204)
  })

  /** Stays open and says when the family changed, or the person's own missions when they have none. The page then reads its snapshot again. */
  api.get('/events', signedIn, async c => {
    const { rows: [m] } = await pool.query('select family_id from family_member where user_id = $1', [c.get('userId')])
    return streamSSE(c, async stream => {
      const ended = Promise.withResolvers<void>()
      stream.onAbort(ended.resolve)
      const leave = hub.add(m?.family_id ?? c.get('userId'), { userId: c.get('userId'), send: () => { stream.writeSSE({ event: 'changed', data: '' }) }, close: ended.resolve })
      // A line now and then shows proxies that the connection is in use.
      stream.write(': \n\n')
      const beat = setInterval(() => { stream.write(': \n\n') }, 25_000)
      await ended.promise
      clearInterval(beat)
      leave()
    })
  })

  api.use('/family/*', signedIn)
  api.route('/family', familyRoutes({ pool, hub, limitUploads: limited(20, 10) }))

  api.use('/missions/*', signedIn)
  api.route('/missions', missionRoutes({ pool, hub }))

  // The values of someone who has no family yet.
  api.use('/own/*', signedIn)
  api.post('/own/values', async c => {
    const userId = c.get('userId')!, name = readName((await readBody(c.req)).name, 40)
    if (!name) return c.json(invalid('name'), 400)
    if ((await pool.query('select 1 from family_member where user_id = $1', [userId])).rowCount) return c.json({ error: 'in_family' }, 409)
    const added = await addValue(pool, { userId, familyId: null }, name)
    if (typeof added === 'string') return c.json({ error: added }, 409)
    hub.changed(userId)
    return c.json(added, 201)
  })
  api.delete('/own/values/:id', async c => {
    const userId = c.get('userId')!, id = c.req.param('id')
    if (!isId(id) || !await removeOwnValue(pool, userId, id)) return c.json({ error: 'not_found' }, 404)
    hub.changed(userId)
    return c.body(null, 204)
  })

  api.delete('/other-start/:id', signedIn, async c => {
    await pool.query('delete from family where other_start_of = $1 and public_id = $2', [c.get('userId'), c.req.param('id')])
    return c.body(null, 204)
  })

  api.all('*', c => c.json({ error: 'not_found' }, 404))
  app.route('/api', api)

  // Only these files: compressing answers with family data can give away what is in them.
  app.use('/assets/*', compress(), serveStatic({
    root: './client/dist',
    onFound: (_path, c) => {
      c.header('Cache-Control', 'public, max-age=31536000, immutable')
      // Scripts and fonts from another address are only used with this. They are the same for everyone.
      if (cdnUrl) c.header('Access-Control-Allow-Origin', '*')
    },
  }))
  // A page kept from before an update asks for files that are gone. It must not get the page itself as a script.
  app.all('/assets/*', c => { c.header('Cache-Control', 'no-store'); return c.notFound() })
  const page = createMiddleware(async (c, next) => { await next(); c.header('Cache-Control', 'no-cache') })
  if (cdnUrl) {
    const html = readFileSync('./client/dist/index.html', 'utf8').replaceAll('="/assets/', `="${cdnUrl}/assets/`)
    app.on('GET', ['/', '/index.html'], page, c => c.html(html))
    app.use('*', page, serveStatic({ root: './client/dist' }))
    app.get('*', c => c.html(html))
  } else {
    app.use('*', page, serveStatic({ root: './client/dist' }))
    app.get('*', serveStatic({ path: './client/dist/index.html' }))
  }

  app.onError((e, c) => {
    console.error(e)
    return c.json({ error: 'server_error' }, 500)
  })
  return app
}
