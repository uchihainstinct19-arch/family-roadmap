import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import type pg from 'pg'
import type { Config } from './config.ts'

export type SendCode = (to: string, code: string, language: 'en' | 'id') => Promise<void>
export type Deps = { config: Config; pool: pg.Pool; sendCode: SendCode }

export function createApp({ pool }: Deps) {
  const app = new Hono()

  app.get('/health', async c => {
    try {
      await pool.query('select 1')
      return c.json({ ok: true })
    } catch {
      return c.json({ ok: false }, 503)
    }
  })

  app.all('/api/*', c => c.json({ error: 'not_found' }, 404))

  app.use('/assets/*', serveStatic({
    root: './client/dist',
    onFound: (_path, c) => { c.header('Cache-Control', 'public, max-age=31536000, immutable') },
  }))
  app.use('*', serveStatic({ root: './client/dist' }))
  app.get('*', serveStatic({ path: './client/dist/index.html' }))

  app.onError((e, c) => {
    console.error(e)
    return c.json({ error: 'server_error' }, 500)
  })
  return app
}
